import type { PublicDraw, Venue } from "./public";

/*
  The replay, as a list of frames. A frame is everything the stage shows after
  one step of the draw, computed up front: playing is moving to the next frame,
  and seeking is jumping to any frame. Nothing is animated from state that only
  exists while playing, so stepping back is as exact as stepping forward.
*/

export type FrameKind = "intro" | "ball" | "drawing" | "pick" | "complete";

export type Known = { opponent: string; venue: Venue };

export type Frame = {
  kind: FrameKind;
  /** How long the frame holds at 1× before the next one. */
  durationMs: number;
  caption: string;
  detail: string | null;
  /** A labelled point on the timeline (the start, each club ball, the end). */
  marker: { label: string; club: string | null } | null;
  /** Club balls out of the bowl so far, the current one included. */
  balls: readonly string[];
  /** The club on the card. */
  current: string | null;
  /** Every club's opponents known so far, in the order they became known. */
  known: Readonly<Record<string, readonly Known[]>>;
  /** How many of the current club's opponents were known before its ball came out. */
  knownBefore: number;
  /** Which of the current club's six is being drawn (1-6), while drawing. */
  drawingNumber: number | null;
  /** Clubs still in the draw for the current club: not itself, not met yet, not already full. */
  pool: readonly string[];
  /** The club just drawn. */
  picked: string | null;
  /** Fixtures drawn so far. */
  fixtures: number;
};

export const GAMES_PER_CLUB = 6;

export const DURATION = {
  intro: 3600,
  ball: 2400,
  drawing: 1800,
  pick: 1600,
  complete: 0,
} as const;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function buildTimeline(draw: PublicDraw): Frame[] {
  const name = new Map(draw.clubs.map((c) => [c.id, c.name]));
  const nameOf = (id: string) => name.get(id) ?? id;
  const venueOf = new Map<string, Venue>();
  for (const f of draw.fixtures) {
    venueOf.set(`${f.home}|${f.away}`, "H");
    venueOf.set(`${f.away}|${f.home}`, "A");
  }

  type State = Omit<Frame, "kind" | "durationMs" | "caption" | "detail" | "marker">;
  let state: State = {
    balls: [],
    current: null,
    known: Object.fromEntries(draw.clubs.map((c) => [c.id, []])),
    knownBefore: 0,
    drawingNumber: null,
    pool: [],
    picked: null,
    fixtures: 0,
  };
  const frames: Frame[] = [];
  const push = (
    head: Pick<Frame, "kind" | "durationMs" | "caption"> & Partial<Pick<Frame, "detail" | "marker">>,
    patch: Partial<State>,
  ) => {
    state = { ...state, ...patch };
    frames.push({ detail: null, marker: null, ...head, ...state });
  };

  push(
    {
      kind: "intro",
      durationMs: DURATION.intro,
      caption: `${draw.competition.name} · ${draw.stage}`,
      detail: `${draw.clubs.length} clubs, one bowl. Every club is drawn ${GAMES_PER_CLUB} different opponents: three at home and three away.`,
      marker: { label: "Start", club: null },
    },
    {},
  );

  for (const { club, opponents } of draw.reveal) {
    const before = state.known[club].length;
    push(
      {
        kind: "ball",
        durationMs: DURATION.ball,
        caption: nameOf(club),
        detail:
          before === GAMES_PER_CLUB
            ? "All six opponents already drawn"
            : before > 0
              ? `${plural(before, "opponent", "opponents")} already drawn · ${GAMES_PER_CLUB - before} to draw`
              : `${GAMES_PER_CLUB} opponents to draw`,
        marker: { label: nameOf(club), club },
      },
      {
        balls: [...state.balls, club],
        current: club,
        knownBefore: before,
        drawingNumber: null,
        pool: [],
        picked: null,
      },
    );

    for (const opponent of opponents) {
      const met = new Set(state.known[club].map((k) => k.opponent));
      const pool = draw.clubs
        .map((c) => c.id)
        .filter((id) => id !== club && !met.has(id) && state.known[id].length < GAMES_PER_CLUB);
      if (!pool.includes(opponent)) throw new Error(`${nameOf(opponent)} cannot be drawn for ${nameOf(club)}`);
      const number = state.known[club].length + 1;
      push(
        {
          kind: "drawing",
          durationMs: DURATION.drawing,
          caption: `Opponent ${number} of ${GAMES_PER_CLUB}`,
          detail: `for ${nameOf(club)}`,
        },
        { drawingNumber: number, pool, picked: null },
      );

      const venue = venueOf.get(`${club}|${opponent}`);
      if (!venue) throw new Error(`${nameOf(club)} and ${nameOf(opponent)} do not meet`);
      const [home, away] = venue === "H" ? [club, opponent] : [opponent, club];
      push(
        { kind: "pick", durationMs: DURATION.pick, caption: `${nameOf(home)} v ${nameOf(away)}` },
        {
          picked: opponent,
          fixtures: state.fixtures + 1,
          known: {
            ...state.known,
            [club]: [...state.known[club], { opponent, venue }],
            [opponent]: [...state.known[opponent], { opponent: club, venue: venue === "H" ? "A" : "H" }],
          },
        },
      );
    }
  }

  push(
    {
      kind: "complete",
      durationMs: DURATION.complete,
      caption: "The draw is complete",
      detail: `${state.fixtures} fixtures · every club plays six, three at home and three away`,
      marker: { label: "Complete", club: null },
    },
    { current: null, knownBefore: 0, drawingNumber: null, pool: [], picked: null },
  );
  return frames;
}

export type ChipState = "idle" | "current" | "pool" | "picked" | "full" | "dim";

/** How a club looks in the list on a given frame. */
export function chipState(frame: Frame, clubId: string): ChipState {
  if (frame.current === clubId) return "current";
  if (frame.kind === "drawing") return frame.pool.includes(clubId) ? "pool" : "dim";
  if (frame.kind === "pick") return frame.picked === clubId ? "picked" : "dim";
  return frame.known[clubId].length === GAMES_PER_CLUB ? "full" : "idle";
}
