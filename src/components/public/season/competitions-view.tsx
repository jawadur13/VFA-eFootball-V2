import Image from "next/image";
import Link from "next/link";
import { listCompetitions } from "@/server/public/competitions";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";

/** The four competition cards for one season — live or archived. */
export async function CompetitionsView({
  seasonId,
  basePath,
}: {
  seasonId: string;
  basePath: string;
}) {
  const competitions = await listCompetitions(seasonId);

  if (competitions.length === 0) {
    return <EmptyState>No competitions configured yet.</EmptyState>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {competitions.map((competition) => {
        const meta = COMPETITION_META[competition.code];
        return (
          <Link
            key={competition.id}
            href={`${basePath}/competitions/${competition.slug}`}
            style={{ ["--comp" as string]: meta.accentVar }}
            className="comp-wash comp-edge flex items-center gap-4 overflow-hidden rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors hover:bg-bg-raised"
          >
            <Image src={meta.logo} alt="" width={56} height={56} />
            <div className="flex flex-col gap-1">
              <span className="text-subtitle font-display text-fg">
                {competition.name}
              </span>
              <span className="text-body text-fg-muted">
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
  );
}
