/*
  The draw as the public sees it: the clubs, the result and the order the
  replay reveals it in. Nothing here says how the draw was balanced (that stays
  in record.ts, on the server); this is all the browser is sent.
*/

export type Venue = "H" | "A";

export type PublicClub = { id: string; name: string; slug: string };

export type PublicDraw = {
  title: string;
  stage: string;
  competition: { name: string; slug: string; code: string };
  season: { number: number; name: string };
  drawnAt: string;
  /** In alphabetical order. */
  clubs: PublicClub[];
  fixtures: { home: string; away: string }[];
  /** Ball by ball: the club drawn, then its opponents not yet known, in the order they are drawn. */
  reveal: { club: string; opponents: string[] }[];
};

/** A club's six games: home first, then away, each alphabetical. */
export function clubGames(draw: PublicDraw, clubId: string) {
  const name = new Map(draw.clubs.map((c) => [c.id, c.name]));
  return draw.fixtures
    .filter((f) => f.home === clubId || f.away === clubId)
    .map((f) => ({
      opponent: f.home === clubId ? f.away : f.home,
      venue: (f.home === clubId ? "H" : "A") as Venue,
    }))
    .sort(
      (a, b) =>
        (a.venue === b.venue ? 0 : a.venue === "H" ? -1 : 1) ||
        (name.get(a.opponent) ?? "").localeCompare(name.get(b.opponent) ?? ""),
    );
}
