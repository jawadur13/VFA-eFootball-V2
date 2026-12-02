import type { ReplayFrame } from "@/components/public/replay-frame";
import {
  BYES,
  feederLabel,
  ordinal,
  ROUNDS,
  TIES,
  type BracketRecord,
  type Entrant,
  type RoundKey,
  type Tie,
  type TieId,
} from "./structure";

/*
  The walk-through, as a list of frames: each one is everything the stage shows
  after one step, so playing is moving to the next and seeking is jumping to any.
*/

export type FrameKind = "intro" | "seeding" | "seed" | "byes" | "round" | "tie" | "complete";

export type Frame = ReplayFrame & {
  kind: FrameKind;
  /** Seeds filled in on the list so far (1 to this number). */
  seeded: number;
  /** The seeds with a bye are marked as through to the Quarter-finals. */
  byes: boolean;
  /** Ties placed so far. */
  placed: readonly TieId[];
  /** The tie placed on this frame. */
  active: TieId | null;
  /** Seeds lit up on the list. */
  lit: readonly number[];
  /** The round being built: the one a phone shows. */
  round: RoundKey;
};

export const DURATION = {
  intro: 4200,
  rule: 5200,
  seed: 1300,
  /** A seed whose line needs reading: a gap in the table, or a club new to it. */
  seedNote: 3600,
  byes: 6000,
  tie: 2800,
  complete: 0,
} as const;

/** The rule behind each round, as the walk-through says it when the round begins. */
const RULES: Record<RoundKey, { caption: string; detail: string }> = {
  R1: {
    caption: "Step 3: Round 1",
    detail: "The highest seed left meets the lowest: 6 v 11, 7 v 10 and 8 v 9. The higher seed plays at home.",
  },
  QF: {
    caption: "Step 4: the Quarter-finals",
    detail: "If every higher seed wins Round 1, the ties are 1 v 8, 2 v 7, 3 v 6 and 4 v 5: the higher the seed, the lower the opponent.",
  },
  SF: {
    caption: "Step 5: the Semi-finals",
    detail: "Seeds 1 and 2 are on opposite sides of the bracket, so they can only meet in the Final.",
  },
  F: {
    caption: "Step 6: the Final",
    detail: "The two Semi-final winners play one match for the cup.",
  },
};

export function buildTimeline(record: BracketRecord): Frame[] {
  const { clubs, season } = record;
  const nameOf = (seed: number) => clubs[seed - 1].name;
  const from = record.seededBy;

  type State = Pick<Frame, "seeded" | "byes" | "placed" | "active" | "lit" | "round">;
  let state: State = { seeded: 0, byes: false, placed: [], active: null, lit: [], round: "R1" };
  const frames: Frame[] = [];
  const push = (
    head: { kind: FrameKind; durationMs: number; caption: string; detail: string; marker?: string },
    patch: Partial<State> = {},
  ) => {
    // What was lit or just placed belongs to its own frame only.
    state = { ...state, active: null, lit: [], ...patch };
    const marker = head.marker ? { label: head.marker, club: null } : null;
    frames.push({ ...head, marker, ...state });
  };

  push({
    kind: "intro",
    durationMs: DURATION.intro,
    caption: `${record.competition.name} · ${season.name}`,
    detail: `${clubs.length} clubs, one knockout bracket. Every tie is a single match, and the loser is out.`,
    marker: "Start",
  });

  push({
    kind: "seeding",
    durationMs: DURATION.rule,
    caption: "Step 1: the seeding",
    detail: `Clubs are ranked by where they finished in the ${from.season} ${from.table}. Nothing is drawn: the seeds decide every tie.`,
    marker: "Step 1: the seeding",
  });
  let previous = 0;
  for (const club of clubs) {
    const gap = club.finish !== null && club.finish > previous + 1;
    const detail =
      club.finish === null
        ? `Was not in the ${from.season} table, so it is seeded after the clubs that were`
        : gap
          ? `${ordinal(club.finish)} in ${from.season}. The club in ${ordinal(club.finish - 1)} is not in ${season.name}, so those below move up`
          : `${ordinal(club.finish)} in ${from.season}`;
    push(
      {
        kind: "seed",
        durationMs: gap || club.finish === null ? DURATION.seedNote : DURATION.seed,
        caption: `Seed ${club.seed}: ${club.name}`,
        detail,
      },
      { seeded: club.seed, lit: [club.seed] },
    );
    previous = club.finish ?? previous;
  }

  push(
    {
      kind: "byes",
      durationMs: DURATION.byes,
      caption: `Step 2: seeds 1 to ${BYES} skip Round 1`,
      detail: `The Quarter-finals have eight places. The top ${BYES} seeds go straight there, and the other ${clubs.length - BYES} clubs play Round 1 for the last three.`,
      marker: "Step 2: the byes",
    },
    { byes: true, lit: clubs.slice(0, BYES).map((c) => c.seed) },
  );

  for (const round of ROUNDS) {
    const rule = RULES[round.key];
    push(
      { kind: "round", durationMs: DURATION.rule, ...rule, marker: rule.caption },
      { round: round.key },
    );
    for (const tie of TIES.filter((t) => t.round === round.key)) {
      push(
        {
          kind: "tie",
          durationMs: DURATION.tie,
          caption: tieCaption(tie, nameOf),
          detail: tieDetail(tie, round.tie, nameOf),
        },
        {
          placed: [...state.placed, tie.id],
          active: tie.id,
          lit: [tie.home, tie.away].flatMap((e) => ("seed" in e ? [e.seed] : [])),
        },
      );
    }
  }

  push({
    kind: "complete",
    durationMs: DURATION.complete,
    caption: "The bracket is set",
    detail: `${TIES.length} matches to find the champion. A match that is level at full time goes to extra time, then penalties.`,
    marker: "Complete",
  });
  return frames;
}

function tieCaption({ home, away }: Tie, nameOf: (seed: number) => string): string {
  const side = (e: Entrant) => ("seed" in e ? nameOf(e.seed) : `winner of ${feederLabel(e.winnerOf)}`);
  const text = `${side(home)} v ${side(away)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function tieDetail({ id, round, home, away }: Tie, name: string, nameOf: (seed: number) => string): string {
  const title = round === "QF" || round === "SF" ? `${name} ${id.slice(-1)}` : name;
  if (!("seed" in home)) return `${title} · the higher seed plays at home`;
  const seeds = "seed" in away ? `seed ${home.seed} v seed ${away.seed}` : `seed ${home.seed}`;
  return `${title} · ${seeds} · ${nameOf(home.seed)} at home`;
}
