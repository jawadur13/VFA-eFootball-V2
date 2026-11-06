import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TAG } from "../cache";

/**
 * That the assistant cannot go stale.
 *
 * This is an invariant over the source, not a test of behaviour — the digest
 * reads a live database and there is no database here. But the failure worth
 * guarding against is not a runtime one anyway. It is this: somebody adds a
 * table, gives it a cache tag, wires it into the pages that show it, and never
 * thinks about the assistant. Nothing breaks. The site is correct. The
 * assistant quietly answers with data from before the change, and keeps doing
 * so for as long as the deployment lives.
 *
 * That is the one bug this whole design is exposed to, because handing a model
 * the entire league means the entire league has to stay current — and it is
 * invisible from every other test in the project. So the rule is blunt: the
 * digest names every tag there is, and adding a tag without adding it here
 * fails the build.
 *
 * `chat` is the single exception, and it is exempt on purpose: it tags the
 * assistant's own log, which is written *by* answering a question. If the
 * digest listened to it, every answer would invalidate the digest that produced
 * it, and the next question would rebuild the whole league from scratch.
 */

const SOURCE = readFileSync(join(__dirname, "digest.ts"), "utf8");

/** Read by /admin/chat, never by anything the digest describes. */
const NOT_ABOUT_THE_LEAGUE = new Set(["chat"]);

describe("the digest's dates", () => {
  it("cuts days in Dhaka time, never from the raw UTC string", () => {
    expect(SOURCE).not.toMatch(/slice(0, 10)/);
    expect(SOURCE).toContain("leagueDate(g.deadline)");
  });
});

describe("the digest's cache tags", () => {
  const expected = Object.values(TAG).filter(
    (tag) => !NOT_ABOUT_THE_LEAGUE.has(tag),
  );

  it.each(expected)("listens to %s", (tag) => {
    expect(SOURCE).toMatch(new RegExp(`TAG\\.${tag}\\b`));
  });

  it("does not listen to its own log", () => {
    // Answering a question writes a row, which expires `chat`. Tagging the
    // digest with it would mean every answer threw away the digest that wrote
    // it — a full rebuild per question, for nothing.
    expect(SOURCE).not.toMatch(/TAG\.chat\b/);
  });

  it("is cached at all", () => {
    expect(SOURCE).toContain('"use cache"');
    expect(SOURCE).toContain("cacheTag(");
  });

  it("has a ceiling as well as tags", () => {
    /*
      Tags are the real freshness guarantee — an admin saving a result expires
      the digest along with the standings page. `cacheLife` covers the one case
      tags cannot: a script writing straight to Postgres never calls `expire()`,
      so without a lifetime the assistant would hold that data for ever.
    */
    expect(SOURCE).toMatch(/cacheLife\(/);
  });
});
