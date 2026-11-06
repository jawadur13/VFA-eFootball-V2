import { describe, expect, it } from "vitest";
import {
  actionPhrase,
  collectIds,
  describeEntry,
  fieldLabel,
  formatValue,
  recordLabel,
  subjectName,
} from "./audit-language";

describe("actionPhrase", () => {
  it("reads as something a person did", () => {
    expect(actionPhrase("team.update")).toBe("edited a club");
    expect(actionPhrase("match.result.save")).toBe("entered a match result");
    expect(actionPhrase("standings.adjustment.add")).toBe("adjusted a club's points");
  });

  it("falls back to a readable form for an action nobody has worded yet", () => {
    // Slightly clumsy on purpose: a new action shipping without its phrase
    // should look a bit wrong, not disappear.
    expect(actionPhrase("widget.frobnicate")).toBe("widget frobnicate");
  });
});

describe("recordLabel", () => {
  it("names the kind of thing, not the table", () => {
    expect(recordLabel("profiles")).toBe("Admin");
    expect(recordLabel("rule_nodes")).toBe("Rule");
    expect(recordLabel("player_match_stats")).toBe("Match");
  });

  it("tidies an unknown table rather than showing the underscore", () => {
    expect(recordLabel("some_new_table")).toBe("some new table");
  });
});

describe("fieldLabel", () => {
  it("uses the word a person would use", () => {
    expect(fieldLabel("logo_url")).toBe("Crest");
    expect(fieldLabel("jersey_no")).toBe("Shirt number");
    expect(fieldLabel("is_super_admin")).toBe("Super admin");
  });

  it("tidies anything without a hand-written label", () => {
    // So adding a column does not mean adding a line to the map.
    expect(fieldLabel("some_new_column")).toBe("Some new column");
  });
});

describe("formatValue", () => {
  it("shows a date-only value as a calendar day, with no invented time", () => {
    expect(formatValue("2026-08-30")).toBe("30 Aug 2026");
    expect(formatValue("2026-08-30T17:59:00Z")).toBe("30 Aug 2026, 23:59");
  });

  it("says nothing rather than leaving a blank that looks like a bug", () => {
    expect(formatValue(null)).toBe("nothing");
    expect(formatValue(undefined)).toBe("nothing");
    expect(formatValue("")).toBe("nothing");
  });

  it("writes a boolean as an answer", () => {
    expect(formatValue(true)).toBe("Yes");
    expect(formatValue(false)).toBe("No");
  });

  it("does not print a UUID at a reader", () => {
    // Thirty-six characters nobody can check against anything.
    expect(formatValue("2b1f5d6c-3e4a-4b7c-9d8e-1f2a3b4c5d6e")).toBe("a linked record");
  });

  it("keeps a number, including zero", () => {
    // Zero is a real score, and must not be swallowed as "nothing".
    expect(formatValue(0)).toBe("0");
    expect(formatValue(3)).toBe("3");
  });

  it("writes a stored date as a date", () => {
    expect(formatValue("2026-03-01T18:30:00Z")).toMatch(/2026/);
  });

  it("leaves ordinary text alone", () => {
    expect(formatValue("Real Madrid")).toBe("Real Madrid");
  });

  it("spells out a small object rather than showing its JSON", () => {
    expect(formatValue({ short_name: "RMA", founded: 1902 })).toBe(
      "Short name: RMA, Founded: 1902",
    );
  });

  it("treats an empty list or object as nothing", () => {
    expect(formatValue([])).toBe("nothing");
    expect(formatValue({})).toBe("nothing");
  });
});

describe("subjectName", () => {
  it("finds which record this was about", () => {
    expect(subjectName(null, { name: "Real Madrid" })).toBe("Real Madrid");
    expect(subjectName({ title: "Season 9 kicks off" }, null)).toBe("Season 9 kicks off");
  });

  it("prefers the name it has now over the one it had", () => {
    // A rename should read as the club it is, not the club it was.
    expect(subjectName({ name: "Old FC" }, { name: "New FC" })).toBe("New FC");
  });

  it("has no subject when the record carries no name", () => {
    expect(subjectName({ home_score: 1 }, { home_score: 2 })).toBeNull();
    expect(subjectName(null, null)).toBeNull();
  });

  it("ignores a name that is only whitespace", () => {
    expect(subjectName(null, { name: "   " })).toBeNull();
  });
});

describe("describeEntry", () => {
  it("puts the admin and what they did into one line", () => {
    const described = describeEntry({
      actorName: "Jawadur Rafid",
      action: "team.update",
      before: { name: "Real Madrid" },
      after: { name: "Real Madrid" },
    });
    expect(described.sentence).toBe("Jawadur Rafid edited a club");
    expect(described.subject).toBe("Real Madrid");
  });
});

describe("plain words for stored codes", () => {
  it("spells out a position", () => {
    expect(formatValue("FW")).toBe("Forward");
    expect(formatValue("GK")).toBe("Goalkeeper");
  });

  it("capitalises a status enum", () => {
    expect(formatValue("scheduled")).toBe("Scheduled");
    expect(formatValue("played")).toBe("Played");
  });

  it("says what a competition format is", () => {
    expect(formatValue("swiss_ko")).toBe("Swiss then knockout");
  });
});

describe("formatValue with resolved names", () => {
  const names = new Map([["2b1f5d6c-3e4a-4b7c-9d8e-1f2a3b4c5d6e", "Real Madrid"]]);

  it("names the record an id points at", () => {
    expect(formatValue("2b1f5d6c-3e4a-4b7c-9d8e-1f2a3b4c5d6e", names)).toBe("Real Madrid");
  });

  it("falls back honestly when the name is not known", () => {
    // A club deleted since the entry was written has no name any more, and
    // inventing one would be worse than admitting it.
    expect(formatValue("11111111-2222-3333-4444-555555555555", names)).toBe(
      "a linked record",
    );
  });

  it("names every id in a list", () => {
    expect(formatValue(["2b1f5d6c-3e4a-4b7c-9d8e-1f2a3b4c5d6e"], names)).toBe("Real Madrid");
  });
});

describe("collectIds", () => {
  it("finds ids wherever they are nested", () => {
    const ids = collectIds({
      team_id: "2b1f5d6c-3e4a-4b7c-9d8e-1f2a3b4c5d6e",
      order: ["11111111-2222-3333-4444-555555555555"],
      nested: { deep: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
      name: "Real Madrid",
      count: 3,
    });
    expect(ids.size).toBe(3);
    expect(ids.has("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee")).toBe(true);
  });

  it("does not mistake ordinary text for an id", () => {
    expect(collectIds({ name: "Real Madrid", note: "not-a-uuid" }).size).toBe(0);
  });
});
