"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

/** Pixels the sheet must be dragged down before letting go closes it. */
const CLOSE_DISTANCE = 80;

type SheetContext = {
  close: () => void;
  drag: {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => void;
    onLostPointerCapture: (e: React.PointerEvent<HTMLElement>) => void;
  };
  contentRef: React.RefObject<HTMLDivElement | null>;
};

const Ctx = React.createContext<SheetContext | null>(null);

function useSheet(): SheetContext {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("Sheet parts must be used inside <Sheet>");
  return ctx;
}

/**
 * A bottom sheet (spec §4.3) on Radix Dialog: focus is trapped, Escape and the
 * overlay close it, and focus returns to the trigger. Dragging the handle or
 * the header down more than 80 px closes it; a shorter drag snaps back.
 *
 * Controlled (`open` + `onOpenChange`) or uncontrolled (`defaultOpen`).
 */
function Sheet({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultOpen);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : uncontrolled;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!controlled) setUncontrolled(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );

  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const start = React.useRef<{ y: number; id: number } | null>(null);
  const offset = React.useRef(0);
  // Bumped by each swipe-close, so the effect below runs even when `open` does not change.
  const [swipeCloses, setSwipeCloses] = React.useState(0);

  /*
    A swipe-close leaves the sheet where it was dropped for the exit animation.
    If it is still open afterwards (a controlled parent refused to close it),
    put it back.
  */
  React.useEffect(() => {
    if (open && contentRef.current) contentRef.current.style.transform = "";
  }, [open, swipeCloses]);

  const drag = React.useMemo<SheetContext["drag"]>(() => {
    const el = () => contentRef.current;
    const end = (e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
      if (!start.current || start.current.id !== e.pointerId) return;
      const node = el();
      const moved = offset.current;
      start.current = null;
      offset.current = 0;
      if (!node) return;
      node.style.transition = "";
      if (!cancelled && moved > CLOSE_DISTANCE) {
        setSwipeCloses((n) => n + 1);
        setOpen(false);
        // Keep it where it was dropped; the close animation takes over.
        return;
      }
      node.style.transform = "";
    };
    return {
      onPointerDown(e) {
        // Leave buttons and links in the header clickable.
        if (e.button !== 0 || (e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
        start.current = { y: e.clientY, id: e.pointerId };
        offset.current = 0;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const node = el();
        if (node) node.style.transition = "none";
      },
      onPointerMove(e) {
        if (!start.current || start.current.id !== e.pointerId) return;
        const dy = Math.max(0, e.clientY - start.current.y);
        offset.current = dy;
        const node = el();
        if (node) node.style.transform = `translateY(${dy}px)`;
      },
      onPointerUp: (e) => end(e, false),
      onPointerCancel: (e) => end(e, true),
      // Capture lost without a pointerup (e.g. the element went away): treat as cancelled.
      // After a normal pointerup the drag has already ended, so this is a no-op.
      onLostPointerCapture: (e) => end(e, true),
    };
  }, [setOpen]);

  const ctx = React.useMemo<SheetContext>(
    () => ({ close: () => setOpen(false), drag, contentRef }),
    [drag, setOpen],
  );

  return (
    <Ctx.Provider value={ctx}>
      <DialogPrimitive.Root open={open} onOpenChange={setOpen} {...props}>
        {children}
      </DialogPrimitive.Root>
    </Ctx.Provider>
  );
}

function SheetTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { showCloseButton?: boolean }) {
  const { drag, contentRef } = useSheet();
  return (
    <DialogPrimitive.Portal data-slot="sheet-portal">
      <DialogPrimitive.Overlay
        data-slot="sheet-overlay"
        className="fixed inset-0 z-50 bg-black/60 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      />
      <DialogPrimitive.Content
        ref={contentRef}
        data-slot="sheet-content"
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-[var(--radius-sheet,20px)] border border-b-0 border-border bg-bg-elev text-fg shadow-e3 outline-none",
          "transition-transform duration-200 ease-out",
          "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom",
          "motion-reduce:transition-none motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none",
          className,
        )}
        {...props}
      >
        <div
          data-slot="sheet-handle"
          className="flex shrink-0 cursor-grab touch-none justify-center pt-3 pb-2 active:cursor-grabbing"
          aria-hidden="true"
          {...drag}
        >
          <span className="h-1.5 w-10 rounded-full bg-fg-subtle/60" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-safe [--pb-safe-min:1rem]">
          {children}
        </div>
        {showCloseButton ? (
          <DialogPrimitive.Close
            data-slot="sheet-close"
            className="absolute top-2 right-2 grid size-9 place-items-center rounded-md text-fg-muted opacity-80 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none pointer-coarse:size-11 [&_svg]:size-4"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** Header area; dragging it down closes the sheet, like the handle. */
function SheetHeader({
  className,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  ...props
}: React.ComponentProps<"div">) {
  const { drag } = useSheet();
  /*
    The caller's handler runs first, then the drag's. A caller can stop a drag
    from starting with preventDefault on pointerdown; the move/end handlers
    always run, so a started drag can never get stuck.
  */
  const compose =
    (
      mine: (e: React.PointerEvent<HTMLElement>) => void,
      theirs: React.PointerEventHandler<HTMLDivElement> | undefined,
      respectPrevented = false,
    ) =>
    (e: React.PointerEvent<HTMLDivElement>) => {
      theirs?.(e);
      if (!(respectPrevented && e.defaultPrevented)) mine(e);
    };
  return (
    <div
      data-slot="sheet-header"
      className={cn("sticky top-0 -mx-4 flex touch-none flex-col gap-1 bg-bg-elev px-4 pt-1 pb-3 pr-12", className)}
      onPointerDown={compose(drag.onPointerDown, onPointerDown, true)}
      onPointerMove={compose(drag.onPointerMove, onPointerMove)}
      onPointerUp={compose(drag.onPointerUp, onPointerUp)}
      onPointerCancel={compose(drag.onPointerCancel, onPointerCancel)}
      onLostPointerCapture={compose(drag.onLostPointerCapture, onLostPointerCapture)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-lg leading-tight font-semibold text-fg", className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-body text-fg-muted", className)}
      {...props}
    />
  );
}

export { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetClose };
