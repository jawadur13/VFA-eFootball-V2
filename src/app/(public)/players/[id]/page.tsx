import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { TeamCrest } from "@/components/public/team-crest";
import { CompetitionBadge } from "@/components/public/competition-badge";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];

export const metadata = { title: "Player — VFA" };

export default async function PlayerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: player } = await supabase
    .from("players")
    .select(
      "id, name, position, jersey_no, rating, photo_url, teams(name, slug, logo_url)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!player) notFound();

  const team = Array.isArray(player.teams) ? player.teams[0] : player.teams;

  const [{ data: perComp }, { data: overall }, { data: competitions }] =
    await Promise.all([
      supabase
        .from("player_competition_stats")
        .select("competition_id, goals, assists, involvement, appearances")
        .eq("player_id", id),
      supabase
        .from("player_overall_stats")
        .select("goals, assists, involvement, appearances")
        .eq("player_id", id)
        .maybeSingle(),
      supabase.from("competitions").select("id, code, name, slug"),
    ]);

  const compMap = new Map(
    (competitions ?? []).map((c) => [
      c.id,
      { code: c.code as Code, name: c.name, slug: c.slug },
    ]),
  );

  const rows = (perComp ?? [])
    .map((r) => ({
      comp: r.competition_id ? compMap.get(r.competition_id) : undefined,
      goals: r.goals ?? 0,
      assists: r.assists ?? 0,
      involvement: r.involvement ?? 0,
      appearances: r.appearances ?? 0,
    }))
    .filter((r) => r.comp);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-bg-elev p-6">
        {player.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={player.photo_url}
            alt={player.name}
            className="size-20 rounded-full object-cover"
          />
        ) : (
          <div className="flex size-20 items-center justify-center rounded-full bg-bg-hover font-display text-2xl font-bold text-fg-body">
            {player.jersey_no ?? player.name[0]}
          </div>
        )}
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold text-fg">
            {player.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <Badge variant="secondary">{player.position}</Badge>
            {player.rating ? <span>Rating {player.rating}</span> : null}
            {team ? (
              <Link
                href={`/teams/${team.slug}`}
                className="flex items-center gap-1 text-accent-blue hover:underline"
              >
                <TeamCrest name={team.name} logoUrl={team.logo_url} size={18} />
                {team.name}
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* Overall totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Goals" value={overall?.goals ?? 0} />
        <StatCard label="Assists" value={overall?.assists ?? 0} />
        <StatCard label="Involvement" value={overall?.involvement ?? 0} />
        <StatCard label="Appearances" value={overall?.appearances ?? 0} />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold text-fg">
          By competition
        </h2>
        {rows.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Competition</TableHead>
                  <TableHead className="text-center">Apps</TableHead>
                  <TableHead className="text-center">Goals</TableHead>
                  <TableHead className="text-center">Assists</TableHead>
                  <TableHead className="text-center">Involvement</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.comp!.slug}>
                    <TableCell>
                      <CompetitionBadge
                        code={r.comp!.code}
                        slug={r.comp!.slug}
                      />
                      <span className="ml-2 text-fg">{r.comp!.name}</span>
                    </TableCell>
                    <TableCell className="tnum text-center">
                      {r.appearances}
                    </TableCell>
                    <TableCell className="tnum text-center font-semibold text-fg">
                      {r.goals}
                    </TableCell>
                    <TableCell className="tnum text-center">
                      {r.assists}
                    </TableCell>
                    <TableCell className="tnum text-center">
                      {r.involvement}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-bg-elev p-6 text-center text-sm text-fg-muted">
            No match stats recorded yet.
          </p>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-border bg-bg-elev p-4">
      <span className="tnum font-display text-2xl font-bold text-fg">
        {value}
      </span>
      <span className="text-xs text-fg-muted">{label}</span>
    </div>
  );
}
