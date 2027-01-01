import { TBD } from "@/lib/labels";
import { slotPattern, type SlotSource } from "@/lib/slot-source";
import { badgeFontSize } from "./club-badge.logic";
import { Tr } from "./tr";

/**
 * The crest of a club nobody knows yet: a dashed ring with a question mark, so
 * it is never read as a club without a logo (`ClubShield`). Same box as a crest,
 * so the real one takes its place without moving anything.
 */
export function PendingCrest({ size }: { size: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: badgeFontSize(size) }}
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-fg-subtle font-display leading-none font-semibold text-fg-subtle"
    >
      ?
    </span>
  );
}

/** Who can still arrive: "Mystic Spyder / RAVENIX", or "Winner of QF1" in the visitor's language. */
export function PendingName({ source }: { source: SlotSource | null | undefined }) {
  if (!source) return <>{TBD}</>;
  if (source.clubs) {
    return (
      <>
        <span className="sr-only">Winner of </span>
        {/* Inline blocks, so a long pair breaks at the slash and not inside a name. */}
        <span className="inline-block">{source.clubs[0]} /</span>{" "}
        <span className="inline-block">{source.clubs[1]}</span>
      </>
    );
  }
  return <Tr en={slotPattern(source)} vars={{ slot: source.slot }} />;
}
