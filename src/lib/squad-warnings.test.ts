import { describe, expect, it } from "vitest";
import {
  captainBadge,
  captainTitle,
  isCaptainRank,
  jerseyWarning,
  parseJersey,
  sharedNumbers,
} from "./squad-warnings";

const wearing = (...numbers: (number | null)[]) =>
  numbers.map((jerseyNo) => ({ jerseyNo }));

describe("sharedNumbers", () => {
  it("says nothing when every shirt is different", () => {
    expect(sharedNumbers(wearing(1, 2, 3))).toEqual([]);
  });

  it("finds the number two players are both wearing", () => {
    expect(sharedNumbers(wearing(7, 10, 7))).toEqual([7]);
  });

  it("does not treat two players without a number as a clash", () => {
    expect(sharedNumbers(wearing(null, null, 9))).toEqual([]);
  });

  it("reports each shared number once, in order", () => {
    expect(sharedNumbers(wearing(10, 4, 10, 4, 10))).toEqual([4, 10]);
  });
});

describe("jerseyWarning", () => {
  it("is silent on a clean squad", () => {
    expect(jerseyWarning(wearing(1, 2, 3))).toBeNull();
  });

  it("names the single shared number", () => {
    expect(jerseyWarning(wearing(9, 9))).toBe("Two players are wearing #9.");
  });

  it("lists several in a readable sentence", () => {
    expect(jerseyWarning(wearing(4, 4, 10, 10))).toBe(
      "More than one player is wearing #4 and #10.",
    );
  });

  it("uses commas beyond two", () => {
    expect(jerseyWarning(wearing(4, 4, 7, 7, 10, 10))).toBe(
      "More than one player is wearing #4, #7 and #10.",
    );
  });

  it("counts three on one number as one clash, not two", () => {
    expect(jerseyWarning(wearing(10, 10, 10))).toBe("Two players are wearing #10.");
  });
});

describe("parseJersey", () => {
  it("accepts an empty box as no number", () => {
    expect(parseJersey("  ")).toEqual({ value: null });
  });

  it("accepts 1 and 99", () => {
    expect(parseJersey("1")).toEqual({ value: 1 });
    expect(parseJersey("99")).toEqual({ value: 99 });
  });

  it("refuses 0, 100 and anything that is not a whole number", () => {
    for (const bad of ["0", "100", "-7", "7.5", "ten", "1e2"]) {
      expect(parseJersey(bad)).toHaveProperty("error");
    }
  });
});

describe("captaincy", () => {
  it("names each rank", () => {
    expect(captainTitle(1)).toBe("Captain");
    expect(captainTitle(2)).toBe("Vice captain");
    expect(captainTitle(5)).toBe("Fifth captain");
  });

  it("has a badge for each", () => {
    expect(captainBadge(1)).toBe("C");
    expect(captainBadge(2)).toBe("VC");
    expect(captainBadge(3)).toBe("3C");
  });

  it("says nothing for everybody else", () => {
    for (const none of [null, undefined, 0, 6]) {
      expect(captainTitle(none)).toBeNull();
      expect(captainBadge(none)).toBeNull();
    }
  });

  it("only recognises 1 to 5", () => {
    expect(isCaptainRank(1)).toBe(true);
    expect(isCaptainRank(5)).toBe(true);
    expect(isCaptainRank(6)).toBe(false);
    expect(isCaptainRank("1")).toBe(false);
    expect(isCaptainRank(null)).toBe(false);
  });
});
