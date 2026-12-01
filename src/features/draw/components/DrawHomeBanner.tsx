import Link from "next/link";
import { ArrowRight, Shuffle } from "lucide-react";
import type { PublicDraw } from "../public";

/** The home page's way in to a draw's replay, for as long as the season it belongs to is live. */
export function DrawHomeBanner({ draw }: { draw: Pick<PublicDraw, "competition" | "season"> }) {
  return (
    <Link
      href={`/competitions/${draw.competition.slug}/draw`}
      style={{ ["--comp" as string]: "var(--comp-vcl)" }}
      className="group comp-wash flex flex-col gap-3 rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors hover:bg-bg-hover sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-comp-vcl/15 text-badge-vcl-fg">
          <Shuffle className="size-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-subtitle font-display text-fg">
            {draw.competition.code} {draw.season.name} draw
          </span>
          <span className="text-small text-fg-muted">
            Watch the {draw.competition.name} draw step by step, and see every club&apos;s six opponents.
          </span>
        </div>
      </div>
      <span className="flex shrink-0 items-center gap-1 text-body font-medium text-accent-blue">
        Watch the draw
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}
