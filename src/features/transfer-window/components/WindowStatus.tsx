"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { TRANSFER_DEADLINE } from "../rules";

/**
 * "Open" or "Closed", decided in the browser after it mounts (the server's
 * clock would disagree with the first client render). Neutral until then.
 */
export function WindowStatus() {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    const deadline = new Date(TRANSFER_DEADLINE).getTime();
    const check = () => setOpen(Date.now() < deadline);
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center gap-2 rounded-full px-3 text-small font-medium tracking-wide uppercase",
        open === null && "bg-bg-raised text-fg-muted",
        open === true && "bg-success/15 text-badge-success-fg",
        open === false && "bg-danger/15 text-badge-danger-fg",
      )}
    >
      <span className="relative flex size-2.5" aria-hidden="true">
        {open ? <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" /> : null}
        <span className={cn("relative inline-flex size-2.5 rounded-full", open === false ? "bg-danger" : open ? "bg-success" : "bg-fg-subtle")} />
      </span>
      {open === null ? "Transfer window" : open ? "Window open" : "Window closed"}
    </span>
  );
}
