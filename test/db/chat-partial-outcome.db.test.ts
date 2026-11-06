/**
 * A cut-off answer is logged as `partial` (plan Task 4.3, migration 0045,
 * audit CHAT-2). Before, the only outcomes the log accepted were answered,
 * refused, rate_limited and error, so an answer that stopped halfway was
 * written as `answered`.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb } from "./harness";

let db: PGlite;

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await db?.close();
});

const insert = (outcome: string, reason: string | null = null) =>
  as(db, { role: "service_role" }, (d) =>
    d.query(
      `insert into chat_messages (session_id, question, answer, outcome, refusal_reason)
       values ('s', 'q', 'a', $1, $2)`,
      [outcome, reason],
    ),
  );

describe("chat_messages.outcome", () => {
  it("accepts partial", async () => {
    await insert("partial", "cut off: timeout");
    const { rows } = await db.query<{ outcome: string }>("select outcome from chat_messages");
    expect(rows).toEqual([{ outcome: "partial" }]);
  });

  it("still accepts the old four", async () => {
    for (const outcome of ["answered", "rate_limited", "error"]) await insert(outcome);
    await insert("refused", "injection");
  });

  it("still refuses anything else", async () => {
    await expect(insert("maybe")).rejects.toThrow(/chat_messages_outcome_valid/);
  });

  it("still needs a reason for a refusal", async () => {
    await expect(insert("refused")).rejects.toThrow(/chat_messages_refusal_has_reason/);
  });
});
