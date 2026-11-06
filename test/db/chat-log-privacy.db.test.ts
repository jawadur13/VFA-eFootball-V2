/**
 * The chat log keeps no raw IP for new rows (plan Task 4.5, migration 0046,
 * audit SEC-12). Ruling R3: the `ip` column stays, nothing is backfilled, and
 * existing rows are untouched; only rows written from now on carry `ip_hash`
 * and a null `ip`, (the app truncates `user_agent`; no DB check).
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

  it("has no user-agent constraint: redacting old IPs still works on long user agents", async () => {
    const ua = "x".repeat(200);
    await insert({ ip: "203.0.113.9", ip_hash: "ab12", user_agent: ua });
    await as(db, { role: "service_role" }, (d) =>
      d.query(
        `update chat_messages set created_at = now() - interval '200 days'`,
      ),
    );
    await as(db, { role: "service_role" }, (d) =>
      d.query(
        `update chat_messages set ip = null, ip_hash = null
          where created_at < now() - interval '150 days'`,
      ),
    );
    const { rows } = await db.query<{ ip: string | null; ip_hash: string | null; user_agent: string }>(
      "select ip, ip_hash, user_agent from chat_messages",
    );
    expect(rows).toEqual([{ ip: null, ip_hash: null, user_agent: ua }]);
  });
});
