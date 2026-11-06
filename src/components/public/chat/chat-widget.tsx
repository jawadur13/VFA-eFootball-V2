"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Dialog } from "radix-ui";
import { MessageCircle, X, ArrowUp, Square, RotateCcw } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { pickStarters, type Starter } from "@/lib/chat-starters";
import { markdownToText } from "@/lib/markdown";
import { splitFrame } from "@/lib/chat-frame";
import { seasonsSubtitle } from "@/lib/chat-subtitle";
import { loadThread, saveThread } from "@/lib/chat-thread-storage";
import { historyToSend, type ThreadMessage } from "@/lib/chat-history";
import { cn } from "@/lib/utils";
import {
  CHAT_MOBILE_QUERY,
  isMobilePanel,
  viewportHeightPx,
} from "@/lib/chat-panel";

/**
 * The VFA Assistant, in the corner of every public page.
 *
 * A button bottom-right; tapping it opens a panel that floats over the page.
 * The page underneath is never pushed, resized or scrolled by it — the whole
 * thing is `position: fixed` and owns nothing but its own rectangle, which is
 * the only arrangement that cannot break a layout it knows nothing about.
 *
 * **Everything it knows lives in this component's state**, with a copy in
 * `sessionStorage` so a reload does not lose the thread; closing the tab ends
 * it. None is kept on the server as a conversation. The server keeps its own log of what was asked — that is a
 * different thing, for the people running the league, and not a memory the
 * assistant has.
 *
 * The answer arrives as a stream and is rendered as it arrives, through the
 * site's own markdown component. That component has no HTML path at all: the
 * parser emits nodes, never markup, so a model that decides to write a
 * `<script>` tag has written the word `<script>`. Sanitising model output is a
 * thing you have to remember to do; this is a thing that cannot happen.
 */

type Message = ThreadMessage;

function subscribeMobile(onChange: () => void) {
  const mql = window.matchMedia(CHAT_MOBILE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function useIsMobilePanel() {
  return useSyncExternalStore(
    subscribeMobile,
    () => isMobilePanel(window.matchMedia(CHAT_MOBILE_QUERY).matches),
    () => false,
  );
}

export function ChatWidget({ seasonCount = null }: { seasonCount?: number | null }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  // Read out once per finished answer; see `finishAnswer`.
  const [announcement, setAnnouncement] = useState("");
  const [starters, setStarters] = useState<Starter[]>([]);

  const sessionId = useRef<string>("");
  const restored = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const mobile = useIsMobilePanel();
  // The visual viewport shrinks when the on-screen keyboard opens; 100dvh
  // does not on iOS. The panel is sized from this so the input stays visible.
  const [vh, setVh] = useState<number | null>(null);

  /*
    Opening the panel, and the two random things that happen when it does.

    Both are decided here rather than at mount, for two reasons. The first is
    correctness: four random starters and a random session id are by definition
    different on the server and in the browser, and anything rendered from them
    before hydration is a mismatch React repairs by throwing the server's HTML
    away. The second is that it is simply better — a visitor who opens the panel
    twice gets four different questions the second time, which is the whole
    point of having sixty of them.
  */
  const openPanel = useCallback(() => {
    /*
      The thread comes back after a reload, the first time the panel opens —
      in a handler, never during render, so the server's HTML and the first
      client render agree.
    */
    if (!restored.current) {
      restored.current = true;
      let store: Storage | null = null;
      try {
        store = window.sessionStorage;
      } catch {
        store = null;
      }
      const saved = loadThread(store);
      if (saved) {
        sessionId.current = saved.sessionId;
        setMessages(saved.messages);
      }
    }
    if (sessionId.current === "") {
      sessionId.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : String(Math.random()).slice(2);
    }
    setStarters(pickStarters());
    setOpen(true);
    // The box is the reason it was opened; put the cursor in it.
    setTimeout(() => input.current?.focus(), 50);
  }, []);

  // Saved once an answer has settled; a half-written one is not worth keeping.
  useEffect(() => {
    if (!restored.current || busy) return;
    let store: Storage | null = null;
    try {
      store = window.sessionStorage;
    } catch {
      store = null;
    }
    saveThread(store, { sessionId: sessionId.current, messages });
  }, [messages, busy]);

  // Follow the answer as it is written.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const on = () => setVh(vv.height);
    on();
    vv.addEventListener("resize", on);
    return () => {
      vv.removeEventListener("resize", on);
      setVh(null);
    };
  }, [open]);

  // A half-finished answer nobody is reading is quota being spent on nothing.
  useEffect(() => () => abort.current?.abort(), []);

  /**
   * The one place an answer counts as finished. The live status below speaks
   * it once, instead of the log announcing fragments as the text grows. Called
   * when the server's end frame arrives (`src/lib/chat-frame.ts`), or when the
   * answer ends without one.
   */
  const finishAnswer = useCallback(
    (text: string) => setAnnouncement(markdownToText(text, true)),
    [],
  );

  /** Set by the Stop button, so its abort is told apart from an unmount. */
  const stopping = useRef(false);

  /**
   * Ask `question`, after the thread `base` (the current one by default; a
   * retry passes the thread without the exchange being retried).
   */
  const send = useCallback(
    async (question: string, base: Message[] = messages) => {
      const text = question.trim();
      if (text.length === 0 || busy) return;

      const history: Message[] = [...base, { role: "user", text }];
      setMessages([...history, { role: "model", text: "" }]);
      setBusy(true);
      setAnnouncement("");

      const controller = new AbortController();
      abort.current = controller;
      stopping.current = false;

      const post = (turns: ReturnType<typeof historyToSend>) =>
        fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ sessionId: sessionId.current, messages: turns }),
        });

      /** Put `message` in place of the answer bubble, and say it once. */
      const land = (message: Message, spoken: string) => {
        setMessages([...history, message]);
        finishAnswer(spoken);
      };

      let body = "";
      try {
        // Signed answers only, with their signatures; see historyToSend.
        let response = await post(historyToSend(base, text));
        /*
          409: the server could not verify the thread it was sent back — most
          likely its signing key changed under a long-open tab. The question is
          still worth answering, so it is asked again on its own rather than
          leaving the panel stuck refusing everything from here on.
        */
        if (response.status === 409) {
          response = await post(historyToSend([], text));
        }

        if (!response.ok || !response.body) {
          const problem = await response
            .json()
            .then((json: { error?: string }) => json.error)
            .catch(() => null);
          const said = problem ?? "Something went wrong. Try again.";
          land({ role: "model", text: said, failed: true }, said);
          return;
        }

        /*
          Read and paint. The last message is replaced rather than appended to,
          so React sees a new array each time and the growing answer is the only
          thing that changes.
        */
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          body += decoder.decode(value, { stream: true });
          // Text up to the control frame only; the frame is never painted.
          setMessages([...history, { role: "model", text: splitFrame(body).text }]);
        }
        body += decoder.decode();

        const { text: answer, end } = splitFrame(body);
        if (answer.trim().length === 0) {
          const said = "No answer came back. Try again.";
          land({ role: "model", text: said, failed: true }, said);
          return;
        }
        /*
          No end frame at all means the connection ended before the server
          could finish — the answer is as cut off as one the server called
          partial, and is shown the same way.
        */
        const outcome = end?.outcome ?? "partial";
        land(
          { role: "model", text: answer, outcome, sig: end?.sig },
          outcome === "partial" ? `${answer}\n\nThe answer was cut off.` : answer,
        );
      } catch (error) {
        if ((error as Error)?.name === "AbortError") {
          // Unmounting is not worth telling anybody about; Stop is.
          if (!stopping.current) return;
          const so = splitFrame(body).text;
          if (so.trim().length > 0) {
            land({ role: "model", text: so, outcome: "partial", stopped: true }, "Stopped.");
          } else {
            land({ role: "model", text: "Stopped.", failed: true }, "Stopped.");
          }
          return;
        }
        const so = splitFrame(body).text;
        if (so.trim().length > 0) {
          land(
            { role: "model", text: so, outcome: "partial" },
            `${so}\n\nThe answer was cut off.`,
          );
        } else {
          const said = "Could not reach the assistant.";
          land({ role: "model", text: said, failed: true }, said);
        }
      } finally {
        setBusy(false);
        abort.current = null;
        stopping.current = false;
      }
    },
    [busy, messages, finishAnswer],
  );

  /** Stop the answer being written. What has arrived stays. */
  const stop = useCallback(() => {
    stopping.current = true;
    abort.current?.abort();
  }, []);

  /** Ask the last question again, in place of the answer it got. */
  const retry = useCallback(() => {
    const asked = messages.at(-2);
    if (!asked || asked.role !== "user") return;
    void send(asked.text, messages.slice(0, -2));
  }, [messages, send]);

  const viewportHeight = viewportHeightPx(vh);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen} modal={mobile}>
      {!open && (
        <button
          ref={launcher}
          type="button"
          onClick={openPanel}
          aria-label="Ask the VFA Assistant"
          className="fixed right-4 bottom-4 z-40 mb-safe flex size-14 items-center justify-center rounded-full bg-accent-blue text-white shadow-e3 transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-bg focus-visible:outline-none"
          style={{ ["--mb-safe-min" as string]: "0px" }}
        >
          <MessageCircle className="size-6" aria-hidden />
        </button>
      )}
      <Dialog.Portal>
        {/*
      Two shapes, one component.

      On a phone it fills what is left below the nav, because a 380px card on a
      360px screen is not a card. From `sm` up it is a panel in the corner, and
      the page stays readable beside it — somebody checking the standings while
      asking about them is the normal case, not an edge one.

      `mb-safe` and `pb-safe` keep it clear of the home indicator on an iPhone.
    */}
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            // The box is the reason it was opened; focus it, not the first button.
            event.preventDefault();
            input.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            launcher.current?.focus();
          }}
          // Outside the panel is the page, which stays usable on desktop.
          onInteractOutside={(event) => event.preventDefault()}
          className="fixed inset-x-3 top-16 bottom-3 z-40 mb-safe flex flex-col overflow-hidden rounded-2xl border border-border bg-bg-elev shadow-e3 max-sm:landscape:top-2 max-sm:landscape:[--chat-off:1.25rem] max-sm:h-[calc(var(--chat-vh,100dvh)-var(--chat-off,4.75rem))] sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-4 sm:h-[min(37rem,max(calc(var(--chat-vh,100dvh)-6rem),min(calc(var(--chat-vh,100dvh)-1.5rem),24rem)))] sm:w-96"
          style={{
            ["--mb-safe-min" as string]: "0px",
            ...(viewportHeight
              ? { ["--chat-vh" as string]: viewportHeight }
              : {}),
          }}
        >
          <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <div className="min-w-0">
              <Dialog.Title className="text-body font-semibold text-fg">
                VFA Assistant
              </Dialog.Title>
              <p className="truncate text-small text-fg-muted">
                {seasonsSubtitle(seasonCount)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="-mr-2 shrink-0 rounded-md p-2 text-fg-subtle hover:bg-bg-hover hover:text-fg"
            >
              <X className="size-5" aria-hidden />
            </button>
          </header>

          <div
            ref={scroller}
            className="flex-1 overflow-y-auto overscroll-contain px-4 py-4"
          >
            {/* Lives inside the dialog, so it mounts when the panel opens: always before the first question can be asked. */}
            <p role="status" aria-live="polite" className="sr-only">
              {announcement}
            </p>
            {messages.length === 0 ? (
              <div className="flex flex-col gap-3">
                <p className="text-small text-fg-muted">
                  Ask me anything about the VFA — results, records, rules, or
                  who has been quietly having a terrible season.
                </p>
                <div className="flex flex-col gap-2">
                  {starters.map((starter) => (
                    <button
                      key={starter.text}
                      type="button"
                      onClick={() => void send(starter.text)}
                      className="rounded-xl border border-border px-3 py-2 text-left text-small text-fg-body transition hover:border-accent-blue hover:bg-bg-hover"
                    >
                      {starter.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ol
                role="log"
                aria-live="off"
                aria-busy={busy}
                aria-label="Conversation"
                className="flex flex-col gap-4"
              >
                {messages.map((message, index) => (
                  <li
                    key={index}
                    className={cn(
                      "flex",
                      message.role === "user" ? "justify-end" : "justify-start",
                    )}
                  >
                    {message.role === "user" ? (
                      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-accent-blue px-3 py-2 text-small break-words text-white">
                        {message.text}
                      </p>
                    ) : message.text.length === 0 ? (
                      <Thinking />
                    ) : (
                      <div
                        className={cn(
                          "max-w-[92%] text-small break-words",
                          message.failed ? "text-danger" : "text-fg-body",
                        )}
                      >
                        {/*
                      Markdown, not plain text — the answers carry links to club
                      and player pages, and a link that arrives as raw brackets
                      is a link nobody clicks.
                    */}
                        <Markdown source={message.text} internalOnly className="gap-2" />
                        {index === messages.length - 1 &&
                          !busy &&
                          (message.failed || message.outcome === "partial") && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                              {message.outcome === "partial" && (
                                <p className="text-small text-fg-muted">
                                  {message.stopped
                                    ? "Stopped."
                                    : "The answer was cut off."}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={retry}
                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-small font-medium text-accent-blue hover:bg-bg-hover pointer-coarse:min-h-11 focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:outline-none"
                              >
                                <RotateCcw className="size-3.5" aria-hidden />
                                Retry
                              </button>
                            </div>
                          )}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <form
            className="flex shrink-0 items-end gap-2 border-t border-border px-3 py-3 pb-safe"
            style={{ ["--pb-safe-min" as string]: "0.75rem" }}
            onSubmit={(event) => {
              event.preventDefault();
              if (busy || draft.trim().length === 0) return;
              void send(draft);
              setDraft("");
            }}
          >
            <textarea
              ref={input}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                // Enter sends, Shift+Enter breaks the line. The convention every
                // chat box has, and the one people's hands already know.
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (busy || draft.trim().length === 0) return;
                  void send(draft);
                  setDraft("");
                }
              }}
              rows={1}
              maxLength={500}
              placeholder="Ask about the VFA…"
              aria-label="Your question"
              className="max-h-28 min-w-0 flex-1 resize-none rounded-xl border border-border bg-bg px-3 py-2 text-base text-fg placeholder:text-fg-subtle md:text-small focus-visible:border-accent-blue focus-visible:outline-none"
            />
            {/*
              While an answer is being written the send button becomes Stop:
              the same place, the same size, so the thumb that sent it can stop
              it.
            */}
            {busy ? (
              <button
                type="button"
                onClick={stop}
                aria-label="Stop"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-bg pointer-coarse:size-11 text-fg transition hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:outline-none"
              >
                <Square className="size-3.5 fill-current" aria-hidden />
              </button>
            ) : (
              <button
                type="submit"
                disabled={draft.trim().length === 0}
                aria-label="Send"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-blue pointer-coarse:size-11 text-white transition hover:brightness-110 disabled:opacity-40"
              >
                <ArrowUp className="size-4" aria-hidden />
              </button>
            )}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * The gap between sending and the first word.
 *
 * A 74,000-token prompt takes a second or two to think about, and a panel
 * showing nothing for two seconds reads as broken. Three dots is the smallest
 * honest thing to put there.
 */
function Thinking() {
  return (
    <p className="flex items-center gap-1 py-1" aria-label="Thinking">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="size-1.5 animate-bounce rounded-full bg-fg-subtle"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </p>
  );
}
