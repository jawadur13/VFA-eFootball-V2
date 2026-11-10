import Image from "next/image";
import Link from "next/link";
import { listCompetitions } from "@/server/public/competitions";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { TeamCrest } from "@/components/public/team-crest";
import { listSeasonHonours } from "@/server/public/honours";

/** The four competition cards for one season — live or archived. */
export async function CompetitionsView({
  seasonId,
  basePath,
}: {
  seasonId: string;
  basePath: string;
}) {
  const [competitions, seasonHonours] = await Promise.all([
    listCompetitions(seasonId),
    listSeasonHonours(),
  ]);
  // Champions and runners-up as written when the season closed; none while it is in play.
  const honoursById = new Map(
    seasonHonours
      .flatMap((season) => season.competitions)
      .flatMap((entry) => (entry.competitionId ? [[entry.competitionId, entry] as const] : [])),
  );

  if (competitions.length === 0) {
    return <EmptyState>No competitions configured yet.</EmptyState>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {competitions.map((competition) => {
        const meta = COMPETITION_META[competition.code];
        const honours = honoursById.get(competition.id);
        const placings = [
          ...(honours?.champion ? [{ label: "Winner", honour: honours.champion }] : []),
          ...(honours?.runnerUp ? [{ label: "Runner-up", honour: honours.runnerUp }] : []),
        ];
        return (
          // The title is the card's link (stretched over it); the clubs are their own
          // links above that, so no link sits inside another.
          <div
            key={competition.id}
            style={{ ["--comp" as string]: meta.accentVar }}
            className="comp-wash comp-edge relative flex items-center gap-4 overflow-hidden rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors focus-within:bg-bg-raised hover:bg-bg-raised"
          >
            <Image src={meta.logo} alt="" width={56} height={56} className="shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <Link
                href={`${basePath}/competitions/${competition.slug}`}
                className="text-subtitle font-display text-fg after:absolute after:inset-0 after:content-['']"
              >
                {competition.name}
              </Link>
              <span className="text-body text-fg-muted">
                {FORMAT_LABEL[competition.format]}
              </span>
              <Badge
                variant={competition.status === "active" ? "default" : "outline"}
                className="w-fit"
              >
                {competition.status}
              </Badge>
              {placings.length > 0 ? (
                <ul className="mt-1 flex flex-col">
                  {placings.map(({ label, honour }) => (
                    <li key={label} className="relative z-10">
                      {honour.teamSlug ? (
                        <Link
                          href={`/teams/${honour.teamSlug}`}
                          className="flex min-h-9 items-center gap-2 text-small text-fg-muted hover:underline pointer-coarse:min-h-11"
                        >
                          <TeamCrest name={honour.subjectName} logoUrl={honour.teamLogo} size={20} />
                          <span className="shrink-0">{label}</span>
                          <span className="min-w-0 truncate text-fg-body">{honour.subjectName}</span>
                        </Link>
                      ) : (
                        <span className="flex min-h-9 items-center gap-2 text-small text-fg-muted">
                          <TeamCrest name={honour.subjectName} logoUrl={honour.teamLogo} size={20} />
                          <span className="shrink-0">{label}</span>
                          <span className="min-w-0 truncate text-fg-body">{honour.subjectName}</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
