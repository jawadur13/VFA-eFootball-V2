"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Tr, useTr } from "@/components/public/tr";
import { cn } from "@/lib/utils";
import { backToTopShown } from "./back-to-top.logic";

/**
 * Back to the top of the page, instantly under reduced motion. Keyboard focus
 * goes to the page's heading, so the next Tab starts from the top too rather
 * than from a button that has just hidden itself.
 */
export function scrollToTop() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  const heading = document.querySelector<HTMLElement>("#main h1");
  if (heading) {
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
}

/** The inline "Back to top" (the rulebook's contents panel and pill). A button: it moves the view, not the address. */
export function BackToTop({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={scrollToTop}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full bg-bg-elev px-3 text-small font-medium text-fg-muted shadow-e1 transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11",
        className,
      )}
    >
      <ArrowUp className="size-4" aria-hidden />
      <Tr en="Back to top" />
    </button>
  );
}

/**
 * The floating "Back to top" on long pages, once the visitor is 1.5 screens
 * down. Stacked over the assistant's launcher (chat-widget.tsx: 48px, 56px
 * from `sm`, 1rem over the app's tab bar) with a 0.75rem gap and centred on
 * it, clear of the home indicator. Fixed, so it never moves the page; hidden,
 * it is inert (not focusable, not read out).
 */
export function FloatingBackToTop() {
  const [shown, setShown] = useState(false);
  const t = useTr();

  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      setShown(backToTopShown(window.scrollY, window.innerHeight));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    schedule(); // a page restored part-way down (Back) gets it straight away
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label={t("Back to top")}
      inert={!shown || undefined}
      data-back-to-top=""
      className={cn(
        "fixed right-[1.125rem] bottom-[calc(var(--app-tabbar-h,0px)+4.75rem)] z-40 mb-safe grid size-11 place-items-center rounded-full bg-bg-elev text-fg shadow-e2 transition duration-200 hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:right-[1.375rem] sm:bottom-[calc(var(--app-tabbar-h,0px)+5.25rem)]",
        shown ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0",
      )}
      style={{ ["--mb-safe-min" as string]: "0px" }}
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
