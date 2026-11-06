/**
 * The numbers the server holds itself to, named in one place.
 *
 * Each used to sit next to the one line that used it, which is fine until
 * somebody asks "how many questions can one visitor ask?" and the answer is in
 * a route handler. The values are unchanged; only their names moved here. The
 * reasoning for each still lives with the code that applies it.
 *
 * Deliberately not `server-only`: this is data, and tests read it.
 */

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** One day, in milliseconds. */
export const ONE_DAY_MS = DAY_MS;

/* ---------------------------------------------------------- rate limits -- */

/** Admin writes per caller per window (`guarded`). */
export const MUTATION_LIMIT = 120;
export const MUTATION_WINDOW_MS = MINUTE_MS;

/** Sign-in attempts per address per window. */
export const LOGIN_LIMIT = 10;
export const LOGIN_WINDOW_MS = 15 * MINUTE_MS;

/** Chat questions per address per window. */
export const CHAT_LIMIT = 10;
export const CHAT_WINDOW_MS = 5 * MINUTE_MS;

/** Chat questions per league day from everybody together, unless overridden. */
export const CHAT_DAILY_CAP_DEFAULT = 2000;
export const CHAT_DAILY_WINDOW_MS = DAY_MS;

/** How many windows the in-memory limiter holds before sweeping expired ones. */
export const RATE_LIMIT_SWEEP_AT = 5000;

/* ----------------------------------------------------------------- chat -- */

/** Largest request body the chat route reads. */
export const CHAT_MAX_BODY_BYTES = 64 * 1024;

/** No more turns than this go to the model; older ones are dropped. */
export const CHAT_MAX_TURNS = 8;
/** And no more characters, across all of them. Dropped oldest-first. */
export const CHAT_MAX_HISTORY_CHARS = 6000;
/** More history items than any real client sends. Beyond this it is junk. */
export const CHAT_MAX_HISTORY_ITEMS = 40;
/** An assistant turn longer than this was not written by the assistant. */
export const CHAT_MAX_MODEL_TURN_CHARS = 20_000;

/** The shortest time a model gets to start answering. */
export const MIN_SLICE_MS = 7_000;
/** Time that must remain before a second attempt is worth starting. */
export const RETRY_BUDGET_MS = 12_000;
/** How long a model that just failed is skipped (the "retirement" cooldown). */
export const MODEL_COOLDOWN_MS = 5 * MINUTE_MS;

/** Days a chat log keeps the address before it is dropped. */
export const IP_RETENTION_DAYS = 150;
