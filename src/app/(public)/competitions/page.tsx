import Image from "next/image";
import Link from "next/link";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Competitions — VFA" };

export default async function CompetitionsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const competitions = await listCompetitions(season.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Competitions</h1>
        <p className="text-fg-muted">
          The four VFA competitions of {season.name}.
        </p>
      </div>

      {competitions.length === 0 ? (
        <EmptyState>No competitions configured yet.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {competitions.map((competition) => {
            const meta = COMPETITION_META[competition.code];
            return (
              <Link
                key={competition.id}
                href={`/competitions/${competition.slug}`}
                className="flex items-center gap-4 rounded-xl border border-border p-5 transition-colors hover:bg-bg-hover"
                style={{
                  background: `linear-gradient(120deg, ${meta.accentVar}18, var(--bg-elev))`,
                }}
              >
                <Image src={meta.logo} alt="" width={56} height={56} />
                <div className="flex flex-col gap-1">
                  <span className="font-display text-lg font-bold text-fg">
                    {competition.name}
                  </span>
                  <span className="text-sm text-fg-muted">
                    {FORMAT_LABEL[competition.format]}
                  </span>
                  <Badge
                    variant={competition.status === "active" ? "default" : "outline"}
                    className="w-fit"
                  >
                    {competition.status}
                  </Badge>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
