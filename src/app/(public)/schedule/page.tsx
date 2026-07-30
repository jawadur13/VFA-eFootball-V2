import { createClient } from "@/utils/supabase/server";
import { toPublicMatch } from "@/lib/public-queries";
import { MatchCard, type PublicMatch } from "@/components/public/match-card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Schedule — VFA" };

const MATCH_SELECT =
  "id, status, home_score, away_score, penalties, home_pens, away_pens, is_two_legged, created_at, week_id, " +
  "competitions(code, slug, name), competition_weeks(number, name), " +
  "rounds(label, number), stages(name), " +
  "home:home_team_id(name, slug, logo_url), away:away_team_id(name, slug, logo_url)";

export default async function SchedulePage() {
  const supabase = await createClient();

  const [{ data: weeks }, { data: rawMatches }] = await Promise.all([
    supabase
      .from("competition_weeks")
      .select("id, number, name, start_date, deadline, status")
      .order("number"),
    supabase.from("matches").select(MATCH_SELECT).not("week_id", "is", null),
  ]);

  const byWeek = new Map<string, PublicMatch[]>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const m of (rawMatches as any[] | null) ?? []) {
    if (!m.week_id) continue;
    const list = byWeek.get(m.week_id) ?? [];
    list.push(toPublicMatch(m));
    byWeek.set(m.week_id, list);
  }

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">
          Gameweek schedule
        </h1>
        <p className="text-fg-muted">
          Gameweeks and their submission deadlines across all competitions.
        </p>
      </div>

      {weeks && weeks.length > 0 ? (
        <div className="flex flex-col gap-8">
          {weeks.map((w) => {
            const matches = byWeek.get(w.id) ?? [];
            return (
              <section key={w.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-fg">
                    Gameweek {w.number}
                    {w.name ? (
                      <span className="font-normal text-fg-muted">
                        {" "}
                        — {w.name}
                      </span>
                    ) : null}
                  </h2>
                  <Badge
                    variant={w.status === "completed" ? "secondary" : "default"}
                  >
                    {w.status === "completed" ? "Completed" : "Active"}
                  </Badge>
                  <span className="text-sm text-fg-subtle">
                    Deadline {fmt(w.deadline)}
                  </span>
                </div>
                {matches.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {matches.map((m) => (
                      <MatchCard key={m.id} match={m} />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-fg-subtle">
                    No matches assigned to this Gameweek.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-fg-muted">
          No Gameweeks scheduled yet.
        </p>
      )}
    </div>
  );
}
