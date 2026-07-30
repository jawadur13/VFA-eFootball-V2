import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WeekDialog } from "./week-dialog";
import { DeleteButton } from "@/components/delete-button";
import { deleteWeek } from "./actions";

export const metadata = { title: "Gameweeks — VFA Admin" };

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "Completed",
  postponed: "Postponed",
  bye: "BYE",
};

export default async function AdminWeeksPage() {
  const supabase = await createClient();

  const { data: weeks } = await supabase
    .from("competition_weeks")
    .select("id, number, name, start_date, deadline, status")
    .order("number");

  const { data: matches } = await supabase
    .from("matches")
    .select(
      "id, week_id, status, group_id, round_id, competitions(name, code), rounds(label, number), stages(name), home:home_team_id(name), away:away_team_id(name)",
    )
    .not("week_id", "is", null);

  const matchesByWeek = new Map<
    string,
    {
      id: string;
      compName: string;
      compCode: string;
      roundLabel: string;
      stageName: string;
      home: string;
      away: string;
      status: string;
    }[]
  >();
  for (const m of matches ?? []) {
    if (!m.week_id) continue;
    const list = matchesByWeek.get(m.week_id) ?? [];
    const roundLabel = m.rounds?.label
      ? m.rounds.label
      : m.rounds?.number
        ? `Round ${m.rounds.number}`
        : null;
    const stageName = m.stages?.name ?? "";
    list.push({
      id: m.id,
      compName: m.competitions?.name ?? m.competitions?.code ?? "—",
      compCode: m.competitions?.code ?? "—",
      roundLabel: roundLabel ?? stageName,
      stageName,
      home: m.home?.name ?? "TBD",
      away: m.away?.name ?? "TBD",
      status: m.status,
    });
    matchesByWeek.set(m.week_id, list);
  }

  const fmtDeadline = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">
            Gameweeks
          </h1>
          <p className="text-sm text-fg-muted">
            One unified Gameweek calendar across all competitions. Assign matches
            to a Gameweek individually from each match&apos;s page, or a whole round
            at once from a competition&apos;s Fixtures tab.
          </p>
        </div>
        <WeekDialog />
      </div>

      {weeks && weeks.length > 0 ? (
        <div className="flex flex-col gap-4">
          {weeks.map((w) => {
            const assigned = matchesByWeek.get(w.id) ?? [];
            return (
              <Card key={w.id}>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    Gameweek {w.number}
                    {w.name ? (
                      <span className="font-normal text-fg-muted">
                        — {w.name}
                      </span>
                    ) : null}
                    <Badge
                      variant={w.status === "completed" ? "secondary" : "default"}
                    >
                      {w.status === "completed" ? "Completed" : "Active"}
                    </Badge>
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    <WeekDialog week={w} />
                    <DeleteButton
                      action={deleteWeek}
                      id={w.id}
                      label={`Gameweek ${w.number}`}
                      description="Deleting a Gameweek unassigns its matches (they are not deleted)."
                    />
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="text-sm text-fg-muted">
                    Starts {w.start_date} · Deadline {fmtDeadline(w.deadline)}
                  </p>
                  {assigned.length > 0 ? (
                    <ul className="divide-y divide-border rounded-md border border-border text-sm">
                      {assigned.map((m) => (
                        <li
                          key={m.id}
                          className="flex items-center justify-between px-3 py-2"
                        >
                          <span className="text-fg">
                            <Badge variant="outline" className="mr-2">
                              {m.compCode}
                            </Badge>
                            {m.roundLabel ? (
                              <span className="mr-2 text-xs text-fg-muted">
                                {m.roundLabel}
                              </span>
                            ) : null}
                            {m.home} vs {m.away}
                          </span>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={
                                m.status === "played" ? "default" : "secondary"
                              }
                            >
                              {STATUS_LABEL[m.status] ?? m.status}
                            </Badge>
                            <Link
                              href={`/admin/matches/${m.id}`}
                              className="text-xs text-fg-muted hover:text-fg"
                            >
                              Open →
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-subtle">
                      No matches assigned to this Gameweek yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-bg-elev py-10 text-center text-fg-muted">
          No Gameweeks yet. Create your first Gameweek to start scheduling.
        </div>
      )}
    </div>
  );
}
