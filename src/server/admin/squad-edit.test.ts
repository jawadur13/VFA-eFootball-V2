import { GENERIC_ERROR } from "@/server/admin/shared";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applySquadEdit, readSquadEdit } from "@/server/admin/squad-edit";
import type { Database } from "@/lib/database.types";

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

describe("readSquadEdit", () => {
  it("reads a number and a captaincy", () => {
    expect(readSquadEdit(form({ jersey_no: "10", captain_rank: "2" }))).toEqual({
      jerseyNo: 10,
      captainRank: 2,
    });
  });

  it("treats blank and the 'none' sentinel as no number and no armband", () => {
    expect(readSquadEdit(form({ jersey_no: " ", captain_rank: "none" }))).toEqual({
      jerseyNo: null,
      captainRank: null,
    });
    expect(readSquadEdit(form({}))).toEqual({ jerseyNo: null, captainRank: null });
  });

  it("rejects a shirt number out of range", () => {
    expect(readSquadEdit(form({ jersey_no: "0" }))).toEqual({
      error: "A shirt number is between 1 and 99.",
    });
    expect(readSquadEdit(form({ jersey_no: "100" }))).toHaveProperty("error");
    expect(readSquadEdit(form({ jersey_no: "7.5" }))).toHaveProperty("error");
  });

  it("rejects a captaincy that does not exist", () => {
    expect(readSquadEdit(form({ captain_rank: "9" }))).toEqual({
      error: "Not a captaincy.",
    });
  });
});

type Call = { patch: unknown; filters: [string, string, unknown][] };

/** A client that records every update chain and answers with a set error. */
function fakeClient(errors: (string | null)[]) {
  const calls: Call[] = [];
  const client = {
    from: () => ({
      update: (patch: unknown) => {
        const call: Call = { patch, filters: [] };
        calls.push(call);
        const message = errors[calls.length - 1] ?? null;
        const chain: Record<string, unknown> = {
          then: (resolve: (v: unknown) => unknown) =>
            resolve({ error: message ? { message } : null }),
        };
        for (const op of ["eq", "neq"]) {
          chain[op] = (col: string, val: unknown) => {
            call.filters.push([op, col, val]);
            return chain;
          };
        }
        return chain;
      },
    }),
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

describe("applySquadEdit", () => {
  it("takes the armband off the previous holder first, then applies the edit", async () => {
    const { client, calls } = fakeClient([null, null]);
    const result = await applySquadEdit(client, "team", "p1", {
      jerseyNo: 9,
      captainRank: 1,
    });
    expect(result).toBeNull();
    expect(calls).toHaveLength(2);
    expect(calls[0].patch).toEqual({ captain_rank: null });
    expect(calls[0].filters).toEqual([
      ["eq", "team_id", "team"],
      ["eq", "captain_rank", 1],
      ["neq", "id", "p1"],
    ]);
    expect(calls[1].patch).toEqual({ jersey_no: 9, captain_rank: 1 });
    expect(calls[1].filters).toEqual([["eq", "id", "p1"]]);
  });

  it("does not touch other players when no armband is named", async () => {
    const { client, calls } = fakeClient([null]);
    await applySquadEdit(client, "team", "p1", { jerseyNo: null, captainRank: null });
    expect(calls).toHaveLength(1);
  });

  it("stops and returns a plain sentence if freeing the armband fails", async () => {
    const { client, calls } = fakeClient(["boom"]);
    const result = await applySquadEdit(client, "team", "p1", {
      jerseyNo: 9,
      captainRank: 2,
    });
    // Postgres text is never shown; the caller gets the plain sentence.
    expect(result).toBe(GENERIC_ERROR);
    expect(calls).toHaveLength(1);
  });
});
