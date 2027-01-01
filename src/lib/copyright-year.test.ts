import { describe, expect, it } from "vitest";
import { copyrightYear } from "./copyright-year";

const DAY = 86_400;
const dhaka = (local: string) => new Date(`${local}+06:00`);

describe("copyrightYear", () => {
  it("is the year in Dhaka, not in UTC", () => {
    // 01:00 on 1 January in Dhaka is still 31 December in UTC.
    expect(copyrightYear(dhaka("2027-01-01T01:00:00")).year).toBe(2027);
    expect(copyrightYear(dhaka("2026-12-31T23:59:59")).year).toBe(2026);
  });

  it("is cached for a day on any ordinary day", () => {
    expect(copyrightYear(dhaka("2027-01-01T00:00:00"))).toEqual({ year: 2027, revalidate: DAY });
    expect(copyrightYear(dhaka("2027-06-15T12:00:00")).revalidate).toBe(DAY);
  });

  it("on 31 December is cached only until midnight", () => {
    expect(copyrightYear(dhaka("2026-12-31T18:00:00")).revalidate).toBe(6 * 3600);
  });

  it("never asks for less than a minute", () => {
    expect(copyrightYear(dhaka("2026-12-31T23:59:58")).revalidate).toBe(60);
  });
});
