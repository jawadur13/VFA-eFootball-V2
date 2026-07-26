import { createClient } from "@/utils/supabase/server";
import { toPublicMatch } from "@/lib/public-queries";
import { MatchCard, type PublicMatch } from "@/components/public/match-card";

export const metadata = { title: "Fixtures — VFA" };

const MATCH_SELECT =
  "id, status, home_score, away_score, penalties, home_pens, away_pens, is_two_legged, created_at, " +
  "competitions(code, slug), competition_weeks(number, name), " +
  "home:home_team_id(name, slug, logo_url), away:away_team_id(name, slug, logo_url)";

export default async function FixturesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select(MATCH_SELECT)
    .in("status", ["scheduled", "live", "postponed"])
    .not("home_team_id", "is", null)
    .not("away_team_id", "is", null)
    .order("created_at");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fixtures: PublicMatch[] = ((data as any[] | null) ?? []).map(
    toPublicMatch,
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Fixtures</h1>
        <p className="text-fg-muted">
          Upcoming matches across all competitions.
        </p>
      </div>
      {fixtures.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {fixtures.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-fg-muted">
          No fixtures scheduled yet.
        </p>
      )}
    </div>
  );
}
