import { describe, expect, it } from "vitest";
import { lastSaleOf, newerSaleSince } from "./undo";

const lot = (id: string, status: string, sale_seq: number | null) => ({ id, status, sale_seq });

describe("lastSaleOf", () => {
  it("is the sold lot with the highest sale_seq", () => {
    const lots = [lot("a", "sold", 1), lot("b", "queued", null), lot("c", "sold", 3), lot("d", "sold", 2)];
    expect(lastSaleOf(lots)).toEqual({ lotId: "c", seq: 3 });
  });
  it("is null when nothing is sold", () => {
    expect(lastSaleOf([lot("a", "queued", null)])).toBeNull();
  });
});

describe("newerSaleSince (the undo dialog's guard)", () => {
  const opened = { lotId: "c", seq: 3 };
  it("no change while the dialog is open: not newer", () => {
    expect(newerSaleSince(opened, { lotId: "c", seq: 3 })).toBe(false);
  });
  it("a sale after the dialog opened: newer", () => {
    expect(newerSaleSince(opened, { lotId: "e", seq: 4 })).toBe(true);
  });
  it("the same sequence number on another lot (an undo then a sale elsewhere): newer", () => {
    expect(newerSaleSince(opened, { lotId: "e", seq: 3 })).toBe(true);
  });
  it("nothing captured (opened with nothing sold), or the sale was undone elsewhere: not a newer sale", () => {
    expect(newerSaleSince(null, { lotId: "e", seq: 4 })).toBe(false);
    expect(newerSaleSince(opened, null)).toBe(false);
    expect(newerSaleSince(opened, { lotId: "d", seq: 2 })).toBe(false);
  });
});
