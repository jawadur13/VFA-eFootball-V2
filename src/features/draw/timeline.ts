import {
  isPrefilled,
  potClubs,
  type DrawRecord,
  type PotNo,
  type TicketKey,
  type Venue,
} from "./model";

/*
  The replay, as a list of frames. A frame is everything the stage shows after
  one step of the draw, computed up front: playing is moving to the next frame,
  and seeking is jumping to any frame. Nothing is animated from state that only
  exists while playing, so stepping back is as exact as stepping forward.
*/

export type FrameKind = "intro" | "ticketsIntro" | "ticket" | "ball" | "options" | "pick" | "complete";

export type Frame = {
  kind: FrameKind;
  /** How long the frame holds at 1× before the next one. */
  durationMs: number;
  caption: string;
  detail: string | null;
  /** A labelled point on the timeline (the pots, each pot's tickets, each club ball, the end). */
  marker: { label: string; club: string | null } | null;
  /** The pot whose tickets are on show, during the ticket draw. */
  ticketPot: 1 | 2 | null;
  /** Tickets taken so far. */
  tickets: Readonly<Record<string, TicketKey>>;
  /** The club that has just taken a ticket. */
  ticketJust: string | null;
  /** Club balls out of the bowls so far, the current one included. */
  drawn: readonly string[];
  /** The club on the card. */
  current: string | null;
  /** Opponent in each slot of each club so far (null while open). */
  slots: Readonly<Record<string, readonly (string | null)[]>>;
  /** Slots of the current club that were already filled when its ball came out. */
  prefilledOnCard: readonly number[];
  /** The slot of the current club being drawn. */
  activeSlot: number | null;
  /** Clubs in the bowl for the active slot. */
  options: readonly string[];
  /** Clubs the basic rules allowed but that would have left the draw impossible to finish. */
  ruledOut: readonly string[];
  /** The club just drawn into the active slot. */
  picked: string | null;
  /** Fixtures drawn so far. */
  fixtures: number;
};

export const DURATION = {
  intro: 4200,
  ticketsIntro: 3600,
  ticket: 2000,
  ball: 2600,
  options: 2000,
  optionsSingle: 1300,
  pick: 1700,
  complete: 0,
} as const;

const flip = (venue: Venue): Venue => (venue === "H" ? "A" : "H");
const venueWord = (venue: Venue) => (venue === "H" ? "Home" : "Away");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function buildTimeline(record: DrawRecord): Frame[] {
  const club = new Map(record.clubs.map((c) => [c.id, c]));
  const name = (id: string) => club.get(id)?.name ?? id;
  const ticketText = (key: TicketKey) =>
    key === "standard"
      ? record.ticketTypes[key].label
      : `${record.ticketTypes[key].label} (${record.ticketTypes[key].note})`;

  type State = Omit<Frame, "kind" | "durationMs" | "caption" | "detail" | "marker">;
  let state: State = {
    ticketPot: null,
    tickets: {},
    ticketJust: null,
    drawn: [],
    current: null,
    slots: Object.fromEntries(record.clubs.map((c) => [c.id, record.slots[c.id].map(() => null)])),
    prefilledOnCard: [],
    activeSlot: null,
    options: [],
    ruledOut: [],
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
      caption: `${record.competition.name} · ${record.stage}`,
      detail: `${record.clubs.length} clubs in three pots, seeded by the Season 08 VPL table. Every club gets six opponents: three at home, three away.`,
      marker: { label: "Pots", club: null },
    },
    {},
  );

  for (const pot of [1, 2] as const) {
    const other = pot === 1 ? 2 : 1;
    push(
      {
        kind: "ticketsIntro",
        durationMs: DURATION.ticketsIntro,
        caption: `Pot ${pot} · schedule tickets`,
        detail: `Two clubs take 2·2·2 (two opponents from each pot). The other two take one more Pot ${other} opponent and one fewer from Pot 3.`,
        marker: { label: `Pot ${pot} tickets`, club: null },
      },
      { ticketPot: pot, ticketJust: null, current: null },
    );
    for (const t of record.ticketDraws.filter((d) => d.pot === pot)) {
      push(
        {
          kind: "ticket",
          durationMs: DURATION.ticket,
          caption: name(t.club),
          detail: `Ticket ${ticketText(t.ticket)}`,
        },
        { tickets: { ...state.tickets, [t.club]: t.ticket }, ticketJust: t.club },
      );
    }
  }

  // Pot 3 clubs all play 2·2·2; they never draw a ticket.
  const potThree = Object.fromEntries(potClubs(record, 3).map((id) => [id, record.tickets[id]]));

  for (const draw of record.clubDraws) {
    const prefilled = draw.picks.filter(isPrefilled);
    const ticket = record.tickets[draw.club];
    push(
      {
        kind: "ball",
        durationMs: DURATION.ball,
        caption: name(draw.club),
        detail:
          `Pot ${draw.pot} · ${ticketText(ticket)}` +
          (prefilled.length > 0
            ? ` · ${plural(prefilled.length, "opponent", "opponents")} already drawn`
            : ""),
        marker: { label: name(draw.club), club: draw.club },
      },
      {
        ticketPot: null,
        ticketJust: null,
        tickets: { ...state.tickets, ...potThree },
        drawn: [...state.drawn, draw.club],
        current: draw.club,
        prefilledOnCard: prefilled.map((p) => p.slot),
        activeSlot: null,
        options: [],
        ruledOut: [],
        picked: null,
      },
    );

    for (const pick of draw.picks) {
      if (isPrefilled(pick)) continue;
      const ruledOut = pick.eligible.filter((id) => !pick.options.includes(id));
      push(
        {
          kind: "options",
          durationMs: pick.options.length === 1 ? DURATION.optionsSingle : DURATION.options,
          caption: `Pot ${pick.pot} · ${venueWord(pick.venue)}`,
          detail:
            pick.options.length === 1
              ? "Only one club can go here"
              : `${pick.options.length} clubs in the bowl` +
                (ruledOut.length > 0
                  ? ` · ${plural(ruledOut.length, "club", "clubs")} left out so the draw can be completed`
                  : ""),
        },
        { activeSlot: pick.slot, options: pick.options, ruledOut, picked: null },
      );

      // The opponent's matching slot: the first open one facing this club's pot at the other venue,
      // the same rule the draw used.
      const x = draw.club;
      const y = pick.picked;
      const potX = club.get(x)?.pot as PotNo;
      const j = record.slots[y].findIndex(
        (s, k) => state.slots[y][k] === null && s.pot === potX && s.venue === flip(pick.venue),
      );
      if (j === -1) throw new Error(`no open slot for ${name(y)} against ${name(x)}`);
      const [home, away] = pick.venue === "H" ? [x, y] : [y, x];
      push(
        { kind: "pick", durationMs: DURATION.pick, caption: `${name(home)} v ${name(away)}`, detail: null },
        {
          picked: y,
          fixtures: state.fixtures + 1,
          slots: {
            ...state.slots,
            [x]: state.slots[x].map((v, k) => (k === pick.slot ? y : v)),
            [y]: state.slots[y].map((v, k) => (k === j ? x : v)),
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
    {
      current: null,
      activeSlot: null,
      options: [],
      ruledOut: [],
      picked: null,
      prefilledOnCard: [],
      ticketJust: null,
    },
  );
  return frames;
}

export type ChipState = "idle" | "drawn" | "current" | "option" | "ruledOut" | "picked" | "dim" | "ticket";

/** How a club looks in its pot on a given frame. */
export function chipState(frame: Frame, clubId: string, pot: PotNo): ChipState {
  if (frame.kind === "ticketsIntro" || frame.kind === "ticket") {
    if (frame.ticketJust === clubId) return "ticket";
    return pot === frame.ticketPot ? "idle" : "dim";
  }
  if (frame.current === clubId) return "current";
  if (frame.kind === "options" || frame.kind === "pick") {
    if (frame.picked === clubId) return "picked";
    if (frame.kind === "options" && frame.options.includes(clubId)) return "option";
    if (frame.kind === "options" && frame.ruledOut.includes(clubId)) return "ruledOut";
    return "dim";
  }
  return frame.drawn.includes(clubId) ? "drawn" : "idle";
}
