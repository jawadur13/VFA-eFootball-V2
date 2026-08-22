import Link from "next/link";
import { Trophy, Medal, Target, Handshake } from "lucide-react";
import type { Honour } from "@/server/public/honours";

const ICON = {
  champion: Trophy,
  runner_up: Medal,
  top_scorer: Target,
  top_assister: Handshake,
} as const;

const LABEL = {
  champion: "Champion",
  runner_up: "Runner-up",
  top_scorer: "Top scorer",
  top_assister: "Most assists",
} as const;

/**
 * The trophies on a club or player page (D16/D39).
 *
 * Reads from the closed-season archive, so it is empty — and simply absent —
 * until the first season closes.
 */
export function HonoursStrip({ honours }: { honours: Honour[] }) {
  if (honours.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-bold text-fg">Honours</h2>
      <ul className="flex flex-wrap gap-2">
        {honours.map((honour, index) => {
          const Icon = ICON[honour.kind];
          const scope =
            honour.competitionCode ?? (honour.kind === "champion" ? "" : "Season");
          return (
            <li
              key={`${honour.seasonSlug}-${honour.competitionId ?? "all"}-${honour.kind}-${index}`}
              className="flex items-center gap-2 rounded-md border border-border bg-bg-elev px-3 py-1.5 text-sm"
            >
              <Icon
                className={
                  honour.kind === "champion"
                    ? "size-4 shrink-0 text-warning"
                    : "size-4 shrink-0 text-fg-subtle"
                }
              />
              <span className="text-fg-body">
                {scope ? `${scope} ` : ""}
                {LABEL[honour.kind]}
                {honour.value !== null ? ` (${honour.value})` : ""}
              </span>
              <Link
                href="/honours"
                className="text-xs text-fg-subtle hover:text-fg-muted hover:underline"
              >
                {honour.seasonName}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
