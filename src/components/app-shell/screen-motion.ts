/**
 * How the app shell animates a screen change (spec §4.3 Motion): a slide
 * when going deeper or coming back up, a fade when switching tabs. Pure, so
 * the decision is testable; ScreenTransition plays it.
 *
 * Built on the same helpers the app bar and the tab bar use (titles.ts), so
 * "deeper" here means exactly what the Back button means by it.
 */
import { parentPath } from "./titles";

export type ScreenMotion = "push" | "pop" | "tab" | "none";

function normalize(pathname: string): string {
  return `/${pathname.split("/").filter(Boolean).join("/")}`;
}

/** `ancestor` is on the Back button's way up from `path` (not `path` itself). */
function isAncestor(ancestor: string, path: string): boolean {
  let step = parentPath(path);
  // The chain always ends at a tab's root; the cap only guards a cycle.
  for (let i = 0; step !== null && i < 16; i++) {
    if (step === ancestor) return true;
    step = parentPath(step);
  }
  return false;
}

/** How the change happened: a link or a push, or the browser's back / forward. */
export type Traversal = "back" | "forward" | null;

/**
 * The motion for a change from `from` to `to`.
 *
 * - The browser's back / forward: pop / push, whatever the paths, since
 *   history is the direction the person actually went. Between two tabs'
 *   own screens it is still a fade.
 * - Back up the Back button's chain (a detail → its list): pop.
 * - To a tab's own screen from anywhere else: tab (a fade). That is what a
 *   tab press is, and also where Back lands from a page outside the chain.
 * - Anything else is a step deeper: push (a club → its player, a table → a
 *   club, a match → a club).
 * - The same screen (only the query or hash changed), or no previous screen
 *   (the first load): none.
 */
export function screenMotion(from: string | null, to: string, traversal: Traversal = null): ScreenMotion {
  if (from === null) return "none";
  const a = normalize(from);
  const b = normalize(to);
  if (a === b) return "none";
  const bothTabs = parentPath(a) === null && parentPath(b) === null;
  if (traversal !== null) return bothTabs ? "tab" : traversal === "back" ? "pop" : "push";
  if (isAncestor(b, a)) return "pop";
  if (parentPath(b) === null) return "tab";
  return "push";
}

type Frame = { opacity: number; transform?: string };

/** Keyframes and timing for each motion: short, and only the new screen moves. */
export const MOTION: Record<
  Exclude<ScreenMotion, "none">,
  { keyframes: Frame[]; duration: number; easing: string }
> = {
  push: {
    keyframes: [
      { opacity: 0, transform: "translateX(24px)" },
      { opacity: 1, transform: "translateX(0)" },
    ],
    duration: 220,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  },
  pop: {
    keyframes: [
      { opacity: 0, transform: "translateX(-24px)" },
      { opacity: 1, transform: "translateX(0)" },
    ],
    duration: 220,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  },
  tab: {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    duration: 160,
    easing: "ease-out",
  },
};
