import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { getCurrentSeason } from "@/server/public/seasons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays } from "lucide-react";
import { DeleteButton } from "@/components/delete-button";
import { EmptyState } from "@/components/public/empty-state";
import { GameweekDialog } from "./gameweek-dialog";
import { MakeCurrentButton, ScrollToCurrent } from "./make-current";
import { deleteGameweek } from "./actions";
import { PageHeader } from "@/components/ui/page-header";
import { deadlineText } from "@/lib/priority-time";
import { PriorityTimeDialog } from "./priority-time-dialog";
import { statusLabel } from "@/lib/labels";

export const metadata = { title: "Gameweeks" };

export default async function AdminGameweeksPage() {
  const actor = await requireAdmin();
  if (!can(actor, "gameweeks.manage"))
    return <NoAccess capability="gameweeks.manage" />;

  const season = await getCurrentSeason();
  const supabase = await authedClient();

  if (!season) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No active season"
        action={{ href: "/admin/seasons", label: "Go to Seasons" }}
      >
        Gameweeks belong to a season. Create or start one first, then come back to
        set out its calendar.
      </EmptyState>
    );
  }

  const [{ data: gameweeks }, { data: matches }] = await Promise.all([
    supabase
      .from("gameweeks")
      .select("id, number, name, start_date, deadline, status, is_current")
      .eq("season_id", season.id)
      .order("number"),
    /*
      Three columns, not nine tables.

      This page used to render every match of the season inside its Gameweek
      card — 190 rows across nineteen cards, and 674kb of HTML that repeated
      `/admin/matches` badge for badge. What a Gameweek page is actually for is
      the Gameweek: its dates, which one is current, and whether the results are
      in. So it counts, and links to the list built for listing.
    */
    supabase
      .from("matches")
      .select(
        "id, gameweek_id, status, is_two_legged, competitions!inner(season_id)",
      )
      .eq("competitions.season_id", season.id)
      .not("gameweek_id", "is", null),
  ]);

  /*
    Played and still to play, per Gameweek.

    Ties are left out of both. A two-legged tie has a row of its own holding
    the aggregate and nobody played it, so counting it would tell an admin
    there is one more match in the week than there is (0025).
  */
  type Tally = { total: number; played: number };
  const byGameweek = new Map<string, Tally>();
  for (const match of matches ?? []) {
    if (!match.gameweek_id || match.is_two_legged) continue;
    const tally = byGameweek.get(match.gameweek_id) ?? { total: 0, played: 0 };
    tally.total += 1;
    if (match.status === "played") tally.played += 1;
    byGameweek.set(match.gameweek_id, tally);
  }


  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Gameweeks"
        description={
          <>
            {season.name} — one calendar across all four competitions. Assign a
            whole round from a competition&apos;s Fixtures tab, or a single
            match from its own page. A fixture with no Gameweek stays off the
            public site.
          </>
        }
        action={<GameweekDialog />}
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-body text-fg-muted">
            <span className="font-semibold text-fg">Priority time:</span>{" "}
            {season.priority_minutes > 0
              ? `the last ${season.priority_minutes} minutes before every deadline. A match not played by then must be started in it.`
              : "off."}
          </p>
          {can(actor, "season.manage") ? (
            <PriorityTimeDialog minutes={season.priority_minutes} />
          ) : null}
        </CardContent>
      </Card>

      {!gameweeks || gameweeks.length === 0 ? (
        <EmptyState>No Gameweeks yet. Add the first one with New Gameweek.</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <ScrollToCurrent />
          {gameweeks.map((gameweek) => {
            const tally = byGameweek.get(gameweek.id) ?? {
              total: 0,
              played: 0,
            };
            const left = tally.total - tally.played;
            return (
              <Card
                key={gameweek.id}
                data-current-gameweek={gameweek.is_current ? "" : undefined}
                // Clear of the sticky app bar when scrolled to.
                className="scroll-mt-20"
              >
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    Gameweek {gameweek.number}
                    {gameweek.name ? (
                      <span className="font-normal text-fg-muted">
                        — {gameweek.name}
                      </span>
                    ) : null}
                    {gameweek.is_current ? <Badge>Current</Badge> : null}
                    <Badge
                      variant={
                        gameweek.status === "completed"
                          ? "secondary"
                          : "outline"
                      }
                    >
                      {statusLabel(gameweek.status)}
                    </Badge>
                    <span className="text-body font-normal text-fg-subtle">
                      Deadline {deadlineText(gameweek.deadline, season.priority_minutes)}
                    </span>
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    {!gameweek.is_current ? (
                      <MakeCurrentButton id={gameweek.id} number={gameweek.number} />
                    ) : null}
                    <GameweekDialog gameweek={gameweek} />
                    <DeleteButton
                      action={deleteGameweek}
                      id={gameweek.id}
                      label={`Gameweek ${gameweek.number}`}
                      description="Its matches are not deleted — they become unscheduled and drop off the public fixture list until reassigned."
                    />
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-3">
                  {tally.total === 0 ? (
                    <p className="text-body text-fg-subtle">
                      No matches assigned yet.
                    </p>
                  ) : (
                    <>
                      <p className="text-body text-fg-muted">
                        {tally.total} match{tally.total === 1 ? "" : "es"} ·{" "}
                        {left === 0 ? (
                          <span className="text-success">all results in</span>
                        ) : (
                          <span className="text-warning">
                            {left} still to enter
                          </span>
                        )}
                      </p>
                      <Link
                        href={`/admin/matches?gameweek=${gameweek.id}`}
                        className="text-body text-fg-body underline-offset-2 hover:underline"
                      >
                        Open the {left === 0 ? "matches" : "list"}
                      </Link>
                      {left > 0 ? (
                        <Link
                          href={`/admin/matches?gameweek=${gameweek.id}&status=scheduled`}
                          className="text-body text-fg-body underline-offset-2 hover:underline"
                        >
                          Just the {left} to enter
                        </Link>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
