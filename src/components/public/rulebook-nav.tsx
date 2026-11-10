"use client";

import { useRef, useState } from "react";
import { ArrowUp, ListTree } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { contentsLabel } from "./rulebook-view.logic";
import { cn } from "@/lib/utils";

/** The parts of a rule the contents needs; a NumberedNode satisfies it. */
type Part = { id: string; anchor: string; number?: string | null; heading: string | null; body: string };

function scrollToTop() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}

/** Moves keyboard focus to a rule, so the next Tab continues from there. */
function focusRule(anchor: string | null) {
  if (anchor) document.getElementById(anchor)?.focus({ preventScroll: true });
}

/** A contents link in the side panel: follows the anchor, then focuses the rule. */
export function ContentsLink({
  anchor,
  className,
  children,
}: {
  anchor: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a href={`#${anchor}`} onClick={() => focusRule(anchor)} className={className}>
      {children}
    </a>
  );
}

/** Scrolls to the top of the page. A button: it moves the view, not the address. */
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
      Back to top
    </button>
  );
}

/**
 * Phones and tablets: a "Contents" pill that stays under the header and opens
 * the section links in a sheet. From `xl` the contents are a side panel, so
 * this hides.
 */
export function RulebookContentsPill({ tree }: { tree: Part[] }) {
  const [open, setOpen] = useState(false);
  const target = useRef<string | null>(null);
  if (tree.length === 0) return null;

  return (
    <div className="sticky top-[4.0625rem] z-30 bg-bg/90 backdrop-blur app:top-[calc(var(--app-bar-h)+env(safe-area-inset-top,0px)+1px)] -mx-1 flex items-center gap-2 py-2 xl:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-bg-elev px-3 text-small font-medium text-fg shadow-e2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11"
          >
            <ListTree className="size-4" aria-hidden />
            Contents
            <span className="text-fg-subtle">{tree.length}</span>
          </button>
        </SheetTrigger>
        <SheetContent
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // Hand focus to the chosen rule rather than back to the pill.
            if (!target.current) return;
            event.preventDefault();
            focusRule(target.current);
            target.current = null;
          }}
        >
          <SheetHeader>
            <SheetTitle>Contents</SheetTitle>
          </SheetHeader>
          <ol className="flex flex-col pb-2">
            {tree.map((node) => (
              <li key={node.id}>
                <a
                  href={`#${node.anchor}`}
                  onClick={() => {
                    target.current = node.anchor;
                    setOpen(false);
                  }}
                  className="flex min-h-11 items-center gap-3 rounded-md px-2 text-body text-fg-body hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {node.number ? <span className="tnum text-fg-muted">{node.number}</span> : null}
                  <span>{contentsLabel(node)}</span>
                </a>
              </li>
            ))}
          </ol>
        </SheetContent>
      </Sheet>
      <BackToTop />
    </div>
  );
}
