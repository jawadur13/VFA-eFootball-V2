"use client";

import { LocateFixed } from "lucide-react";
import { includesClub } from "@/lib/my-club";
import { useMyClub } from "@/lib/use-my-club";
import { cn } from "@/lib/utils";
import { Tr } from "./tr";

/**
 * Marks a row, card or match as the signed-in manager's own: an sr-only
 * "Your club" that is also the hook for the accent edge in globals.css
 * (`[data-club-row]:has([data-my-club])`). Renders nothing for anyone else,
 * on the server and while hydrating, and nothing it draws takes up space — so
 * it appearing never moves the page.
 *
 * `except`: on a club's own page every match is that club's, so a manager
 * looking at their own club gets no highlight there (everything would be one).
 */
export function MyClubTag({
  clubs,
  label = "Your club",
  except,
}: {
  clubs: readonly (string | null | undefined)[];
  label?: "Your club" | "Your club's match";
  except?: string | null;
}) {
  const mine = useMyClub();
  if (!includesClub(clubs, mine) || mine?.id === except) return null;
  return (
    <span data-my-club="" className="sr-only">
      <Tr en={label} />
    </span>
  );
}

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls the visitor's row into the middle of the screen and puts keyboard focus on it. */
function jumpTo(scopeId: string, clubId: string) {
  const scope = document.getElementById(scopeId) ?? document;
  // Cards and table are both in the page (container queries show one): take the one on show.
  const row = [...scope.querySelectorAll<HTMLElement>(`[data-club-row="${CSS.escape(clubId)}"]`)].find(
    (el) => el.getClientRects().length > 0,
  );
  if (!row) return;
  row.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" });
  const target = row.querySelector<HTMLElement>("a[href], button") ?? row;
  if (target === row && !row.hasAttribute("tabindex")) row.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

/**
 * "Jump to my club", for a long table. Only for a signed-in manager whose club
 * is in it (`clubs`, the ids the server listed); nothing otherwise.
 *
 * Its slot is rendered for everyone, from the server, already the button's
 * size on a phone (an icon button there, the label is for screen readers), so
 * the button arriving after hydration never moves or wraps anything. From
 * `sm` the slot is the labelled button's measured width (149px in English,
 * 9.5rem), so nothing beside it reflows either; put the slot in a toolbar row of
 * `MY_CLUB_SLOT` height (lib/my-club.ts) so the row's height does not change either.
 */
export function JumpToMyClub({
  clubs,
  scopeId,
  className,
}: {
  clubs: readonly string[];
  /** The id of the element holding the table(s). */
  scopeId: string;
  className?: string;
}) {
  const mine = useMyClub();
  return (
    <span className={cn("flex shrink-0 justify-end max-sm:w-8 max-sm:pointer-coarse:w-11 sm:min-w-[9.5rem]", className)}>
      {mine && includesClub(clubs, mine) ? (
        <button
          type="button"
          onClick={() => jumpTo(scopeId, mine.id)}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-bg-elev text-small font-medium text-fg shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:w-8 sm:px-3 pointer-coarse:h-11 max-sm:pointer-coarse:w-11"
        >
          <LocateFixed className="size-4 text-accent-blue" aria-hidden />
          <span className="max-sm:sr-only">
            <Tr en="Jump to my club" />
          </span>
        </button>
      ) : null}
    </span>
  );
}
