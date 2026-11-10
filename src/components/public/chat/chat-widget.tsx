"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { chatLauncherHidden, scrollAway } from "@/lib/chat-visibility";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";

/**
 * The VFA Assistant's launcher, in the corner of every public page.
 *
 * Only the button is in the page's own bundle. The panel — the dialog, the
 * streaming logic and the markdown renderer — is fetched the first time it is
 * opened, so a visitor who never asks anything never downloads it. Once loaded
 * it stays mounted, closed or open, so the thread and any answer still being
 * written survive closing the panel.
 */
const ChatPanel = dynamic(
  () =>
    import("./chat-panel")
      .then((m) => m.ChatPanel)
      // A chunk that fails to load (offline, a deploy in between) must not reach
      // the route's error boundary and take the page with it.
      .catch(() => Unavailable),
  { ssr: false },
);

/** Stands in for the panel when its chunk could not be fetched. */
function Unavailable({
  open,
  onOpenChange,
  onMounted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMounted: () => void;
}) {
  useEffect(() => {
    onMounted();
  }, [onMounted]);
  if (!open) return null;
  return (
    <div
      role="alert"
      className="fixed right-4 bottom-[calc(var(--app-tabbar-h,0px)+1rem)] z-40 mb-safe flex max-w-72 flex-col gap-2 rounded-2xl border border-border bg-bg-elev p-4 text-body text-fg shadow-e3"
      style={{ ["--mb-safe-min" as string]: "0px" }}
    >
      <p>The assistant could not be loaded. Check your connection and reload the page.</p>
      <button
        type="button"
        onClick={() => onOpenChange(false)}
        className="self-end rounded-md border border-input px-3 py-1.5 text-body hover:bg-bg-hover"
      >
        Close
      </button>
    </div>
  );
}

export function ChatWidget({ seasonCount = null }: { seasonCount?: number | null }) {
  const [open, setOpen] = useState(false);
  // Set on the first press and never cleared: the panel keeps its state after that.
  const [loaded, setLoaded] = useState(false);
  // True once the panel (or its fallback) has mounted. Until then the launcher
  // stays on screen, so pressing it never makes the button vanish into a gap.
  const [ready, setReady] = useState(false);
  const onMounted = useCallback(() => setReady(true), []);
  const launcher = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  // Slid out of the way while the visitor scrolls down; back on scroll-up.
  const [away, setAway] = useState(false);
  useEffect(() => {
    let state = { last: window.scrollY, away: false };
    const onScroll = () => {
      state = scrollAway(state, window.scrollY);
      setAway(state.away);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const hidden = chatLauncherHidden(pathname);

  return (
    <>
      {!hidden && !(open && ready) && (
        <button
          ref={launcher}
          type="button"
          onClick={() => {
            setLoaded(true);
            setOpen(true);
          }}
          aria-label="Ask the VFA Assistant"
          // Slid away, it is out of reach entirely: not focusable, not read out.
          inert={away || undefined}
          /*
            --app-tabbar-h (globals.css; set while the app tab bar is on the page, else 0)
            lifts the launcher over the tab bar, and slides it that much further
            when away so it clears the bar rather than resting on it.
          */
          className={`fixed right-4 bottom-[calc(var(--app-tabbar-h,0px)+1rem)] z-40 mb-safe flex size-12 items-center justify-center rounded-full bg-accent-blue text-primary-foreground shadow-e3 transition duration-200 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-bg focus-visible:outline-none motion-reduce:transition-none sm:size-14 ${away ? "translate-y-[calc(6rem+var(--app-tabbar-h,0px)+env(safe-area-inset-bottom))]" : ""}`}
          style={{ ["--mb-safe-min" as string]: "0px" }}
        >
          <MessageCircle className="size-6" aria-hidden />
        </button>
      )}
      {loaded ? (
        <ChatPanel
          seasonCount={seasonCount}
          open={open}
          onOpenChange={setOpen}
          launcher={launcher}
          onMounted={onMounted}
        />
      ) : null}
    </>
  );
}
