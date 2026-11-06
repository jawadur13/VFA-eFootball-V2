/**
 * The chat log keeps no raw IP for new rows (plan Task 4.5, migration 0046,
 * audit SEC-12). Ruling R3: the `ip` column stays, nothing is backfilled, and
 * existing rows are untouched; only rows written from now on carry `ip_hash`
 * and a null `ip`, and a bounded `user_agent`.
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

const insert = (cols: Record<string, string | null>) => {
  const names = Object.keys(cols);
  return as(db, { role: "service_role" }, (d) =>
    d.query(
      `insert into chat_messages (session_id, question, outcome, ${names.join(", ")})
       values ('s', 'q', 'answered', ${names.map((_, i) => `$${i + 1}`).join(", ")})`,
      Object.values(cols),
    ),
  );
};

describe("chat_messages privacy columns", () => {
  it("has an ip_hash column, and keeps the ip column", async () => {
    const { rows } = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
        where table_name = 'chat_messages' and column_name in ('ip', 'ip_hash')
        order by column_name`,
    );
    expect(rows.map((r) => r.column_name)).toEqual(["ip", "ip_hash"]);
  });

  it("stores a hash with a null ip", async () => {
    await insert({ ip_hash: "ab12", ip: null });
    const { rows } = await db.query<{ ip: string | null; ip_hash: string | null }>(
      "select ip, ip_hash from chat_messages",
    );
    expect(rows).toEqual([{ ip: null, ip_hash: "ab12" }]);
  });

  it("leaves the ip column alone: nothing is backfilled or rewritten", async () => {
    await insert({ ip: "203.0.113.9", user_agent: "curl/8" });
    const { rows } = await db.query<{ ip: string | null; ip_hash: string | null }>(
      "select ip, ip_hash from chat_messages",
    );
    expect(rows).toEqual([{ ip: "203.0.113.9", ip_hash: null }]);
  });

  it("refuses a user agent past 120 characters on a new row", async () => {
    await expect(insert({ user_agent: "x".repeat(121) })).rejects.toThrow(
      /chat_messages_user_agent_short/,
    );
    await insert({ user_agent: "x".repeat(120) });
  });
});
