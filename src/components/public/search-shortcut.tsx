"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { shouldOpenSearch } from "@/lib/search-shortcut";

/** Marks every box the shortcut may focus: the /search page's, then the header's. */
export const SEARCH_INPUT_ATTR = "data-site-search";

/** A modal is open somewhere (Radix sheets and dialogs, a native <dialog>). */
function dialogOpen(): boolean {
  return Boolean(
    document.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open]'),
  );
}

/**
 * Focus a search box already on screen: the /search page's own first, then the
 * website header's (visible at lg and up). `false` when none is visible, so the
 * caller goes to /search instead. Exported for the app bar's search button.
 */
export function focusSiteSearch(): boolean {
  const boxes = [
    ...document.querySelectorAll<HTMLInputElement>(`input[${SEARCH_INPUT_ATTR}="page"]`),
    ...document.querySelectorAll<HTMLInputElement>(`input[${SEARCH_INPUT_ATTR}="header"]`),
  ];
  const box = boxes.find((el) => el.getClientRects().length > 0);
  if (!box) return false;
  box.focus();
  box.select();
  return true;
}

/**
 * `/` and Ctrl+K / ⌘K open search from anywhere on a desktop (the rules are in
 * `lib/search-shortcut.ts`). Renders nothing; one listener on the document.
 */
export function SearchShortcut() {
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const el = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const target = el
        ? {
            tagName: el.tagName,
            isContentEditable: el.isContentEditable,
            role: el.getAttribute("role"),
            inWidget: Boolean(el.closest('[role="listbox"], [role="menu"], [role="grid"]')),
          }
        : null;
      const context = {
        finePointer: window.matchMedia("(pointer: fine)").matches,
        dialogOpen: dialogOpen(),
      };
      if (!shouldOpenSearch(event, target, context)) return;
      // Keep the `/` out of the box, and Ctrl+K away from the browser's own search.
      event.preventDefault();
      if (!focusSiteSearch()) router.push("/search");
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [router]);

  return null;
}
