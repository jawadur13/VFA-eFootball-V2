/**
 * The questions the empty panel suggests.
 *
 * An empty chat box is a hard thing to answer. People do not know what a thing
 * knows until it shows them, and "Ask me about the VFA" tells them nothing —
 * so the panel opens with four real questions, and tapping one asks it.
 *
 * **Four at random from a pool of sixty-odd, not four fixed ones.** A fixed set
 * teaches everybody the same four things and makes the assistant look like it
 * knows four things. A rotating set means the second visit shows something new,
 * and somebody who comes back a few times ends up with a fair picture of how
 * much is actually in here — which is a lot more than four questions' worth.
 *
 * The pool is deliberately uneven in tone. Some are the obvious league
 * questions, some are trivia nobody would think to ask, some are about the
 * rules, one or two are just funny. That mix is the point: it says the thing
 * will take a silly question as happily as a serious one.
 *
 * Every question here is answerable from the records. That is the constraint
 * the pool is written against — a suggested question the assistant then has to
 * refuse would be a strange way to introduce it.
 */

export type Category =
  | "records"
  | "history"
  | "trivia"
  | "fun"
  | "rules"
  | "now"
  | "clubs"
  | "players";

export type Starter = { text: string; category: Category };

export const STARTERS: Starter[] = [
  // --- the all-time numbers -------------------------------------------------
  { text: "Which club has won the most titles?", category: "records" },
  { text: "What is the biggest win in VFA history?", category: "records" },
  { text: "Which club has scored the most goals ever?", category: "records" },
  { text: "Who has the best win rate of any club?", category: "records" },
  { text: "How many matches have been played in the VFA?", category: "records" },
  { text: "Which club has conceded the most?", category: "records" },
  { text: "How many goals a game does this league average?", category: "records" },
  { text: "Which club has finished runner-up the most times?", category: "records" },
  { text: "Has any club won back-to-back titles?", category: "records" },
  { text: "Which club has played the most matches?", category: "records" },

  // --- what happened, and when ---------------------------------------------
  { text: "Who won the very first VFA season?", category: "history" },
  { text: "Tell me the story of the VFA in five sentences.", category: "history" },
  { text: "Which clubs have been here since the beginning?", category: "history" },
  { text: "Who won each season? Give me the full list.", category: "history" },
  { text: "Which seasons have no results on record, and why?", category: "history" },
  { text: "Which clubs are retired and no longer play?", category: "history" },
  { text: "How has the league changed since Season 1?", category: "history" },
  { text: "What was the closest title race?", category: "history" },
  { text: "Which club waited longest for a first trophy?", category: "history" },
  { text: "What is the most recent big upset?", category: "history" },

  // --- things nobody thinks to ask -----------------------------------------
  { text: "Has a match ever finished with more than eight goals?", category: "trivia" },
  { text: "What is the most common scoreline in the VFA?", category: "trivia" },
  { text: "Has any club gone a whole season unbeaten?", category: "trivia" },
  { text: "Which two clubs have played each other the most?", category: "trivia" },
  { text: "What is the highest-scoring draw ever?", category: "trivia" },
  { text: "Has a club ever won a title without losing at home?", category: "trivia" },
  { text: "Which club has drawn the most matches?", category: "trivia" },
  { text: "What is the worst season any club has had?", category: "trivia" },
  { text: "Have any two clubs finished level on points?", category: "trivia" },
  { text: "Which club scores the most and still wins the least?", category: "trivia" },

  // --- for the fun of it ----------------------------------------------------
  { text: "Which club is the most dramatic?", category: "fun" },
  { text: "Sell me on supporting the least successful club.", category: "fun" },
  { text: "Give me one fact about the VFA that sounds made up.", category: "fun" },
  { text: "Which club would you say is due some luck?", category: "fun" },
  { text: "Describe the VFA to somebody who has never heard of it.", category: "fun" },
  { text: "Pick a club for me based on nothing but vibes.", category: "fun" },
  { text: "What is the single most brutal result in the archive?", category: "fun" },
  { text: "If the league had a villain, who would it be?", category: "fun" },
  { text: "What is the best rivalry here?", category: "fun" },
  { text: "Which club name is the best? Defend your answer.", category: "fun" },

  // --- how it works ---------------------------------------------------------
  { text: "How does the VFA decide the champion?", category: "rules" },
  { text: "What happens if two clubs finish level on points?", category: "rules" },
  { text: "How do I join the VFA?", category: "rules" },
  { text: "What are the rules about transfers?", category: "rules" },
  { text: "What counts as a walkover?", category: "rules" },
  { text: "How many competitions are there in a season?", category: "rules" },
  { text: "What are the squad rules?", category: "rules" },
  { text: "What happens if somebody does not play their match?", category: "rules" },

  // --- the season being played now -----------------------------------------
  { text: "Who is top of the table right now?", category: "now" },
  { text: "What happened in the last Gameweek?", category: "now" },
  { text: "Which Gameweek are we on?", category: "now" },
  { text: "Who is still in the title race?", category: "now" },
  { text: "How is my club doing this season?", category: "now" },
  { text: "What are the results so far this season?", category: "now" },
  { text: "Is anybody unbeaten this season?", category: "now" },
  { text: "What is the latest news?", category: "now" },

  // --- clubs ----------------------------------------------------------------
  { text: "Tell me about FC Narsingdi Blasters.", category: "clubs" },
  { text: "How many clubs are in the league?", category: "clubs" },
  { text: "Which club should I be scared of?", category: "clubs" },
  { text: "Compare the two most successful clubs.", category: "clubs" },
  { text: "Which club has improved the most?", category: "clubs" },
  { text: "Who manages which club?", category: "clubs" },
  { text: "What does a club's record look like head to head?", category: "clubs" },

  // --- players --------------------------------------------------------------
  { text: "Who has scored the most goals?", category: "players" },
  { text: "Who has the most assists?", category: "players" },
  { text: "How many players are registered?", category: "players" },
  { text: "Which player has won the most golden boots?", category: "players" },
  { text: "Who scored in Season 5?", category: "players" },
  { text: "Which club has the deepest squad?", category: "players" },
];

/**
 * Four questions, from four different categories.
 *
 * Picking four at random from the flat list gives four records questions about
 * one time in twenty, which looks broken — like the assistant only does one
 * thing. Drawing from separate categories guarantees the four on screen look
 * like four different kinds of question, which is the actual job: showing the
 * range, not showing four questions.
 *
 * `random` is injectable so a test can pin it. Nothing else needs it.
 */
export function pickStarters(
  count = 4,
  random: () => number = Math.random,
  pool: Starter[] = STARTERS,
): Starter[] {
  const byCategory = new Map<Category, Starter[]>();
  for (const starter of pool) {
    const list = byCategory.get(starter.category) ?? [];
    list.push(starter);
    byCategory.set(starter.category, list);
  }

  const categories = shuffle([...byCategory.keys()], random);
  const picked: Starter[] = [];

  for (const category of categories) {
    if (picked.length === count) break;
    const list = byCategory.get(category);
    if (!list || list.length === 0) continue;
    picked.push(list[Math.floor(random() * list.length)]);
  }

  /*
    Fewer categories than questions wanted — only reachable if the pool is
    trimmed below four categories, but a suggestion list that silently returns
    three items is a worse bug than one line guarding against it.
  */
  if (picked.length < count) {
    for (const starter of shuffle(pool, random)) {
      if (picked.length === count) break;
      if (!picked.includes(starter)) picked.push(starter);
    }
  }

  return picked;
}

/** Fisher-Yates, on a copy. */
function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
