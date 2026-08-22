import Link from "next/link";
import { listSeasons } from "@/server/public/seasons";
import { listSeasonHonours } from "@/server/public/honours";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Seasons — VFA",
  description: "Every VFA season, live and archived.",
};

export default async function SeasonsIndexPage() {
  const [seasons, honours] = await Promise.all([listSeasons(), listSeasonHonours()]);

  const championsOf = new Map(
    honours.map((season) => [
      season.seasonSlug,
      season.competitions
        .filter((c) => c.champion)
        .map((c) => `${c.competitionCode ?? ""} ${c.champion!.subjectName}`.trim()),
    ]),
  );

  const shown = seasons.filter((season) => season.status !== "upcoming");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Seasons</h1>
        <p className="text-fg-muted">
          The live season sits on the normal pages; closed ones keep their own
          permanent addresses here.
        </p>
      </div>

      {shown.length === 0 ? (
        <EmptyState>No season has started yet.</EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          {shown.map((season) => {
            const champions = championsOf.get(season.slug) ?? [];
            return (
              <Link
                key={season.id}
                href={season.status === "active" ? "/" : `/seasons/${season.slug}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-elev p-5 transition-colors hover:bg-bg-hover"
              >
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-bold text-fg">
                      {season.name}
                    </span>
                    <Badge variant={season.status === "active" ? "default" : "outline"}>
                      {season.status === "active" ? "live" : "archived"}
                    </Badge>
                  </span>
                  <span className="text-sm text-fg-muted">
                    {season.started_on ?? "—"}
                    {season.ended_on ? ` → ${season.ended_on}` : ""}
                  </span>
                </div>
                {champions.length > 0 ? (
                  <span className="flex flex-wrap gap-1.5">
                    {champions.map((champion) => (
                      <Badge key={champion} variant="secondary">
                        {champion}
                      </Badge>
                    ))}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
