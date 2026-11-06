"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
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
const ChatPanel = dynamic(() => import("./chat-panel").then((m) => m.ChatPanel), {
  ssr: false,
});

export function ChatWidget({ seasonCount = null }: { seasonCount?: number | null }) {
  const [open, setOpen] = useState(false);
  // Set on the first press and never cleared: the panel keeps its state after that.
  const [loaded, setLoaded] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);

  return (
    <>
      {!open && (
        <button
          ref={launcher}
          type="button"
          onClick={() => {
            setLoaded(true);
            setOpen(true);
          }}
          aria-label="Ask the VFA Assistant"
          className="fixed right-4 bottom-4 z-40 mb-safe flex size-14 items-center justify-center rounded-full bg-accent-blue text-white shadow-e3 transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-bg focus-visible:outline-none"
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
        />
      ) : null}
    </>
  );
}
