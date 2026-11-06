import { describe, expect, it } from "vitest";
import {
  CAPABILITY_LABELS,
  GRANTABLE_CAPABILITIES,
  RESERVED_CAPABILITIES,
  can,
  isAdmin,
  type Actor,
  type AdminCapability,
} from "@/server/auth";

const actor = (over: Partial<Actor> = {}): Actor => ({
  id: "u1",
  role: "admin",
  displayName: "Test",
  avatarUrl: null,
  isOwner: false,
  isSuperAdmin: false,
  capabilities: [],
  ...over,
});

const everyCapability = Object.keys(CAPABILITY_LABELS) as AdminCapability[];

describe("can", () => {
  it("refuses a signed-out visitor", () => {
    expect(can(null, "teams.manage")).toBe(false);
  });

  it("refuses a manager even one holding a capability row or the owner flag", () => {
    expect(
      can(actor({ role: "manager", capabilities: ["teams.manage"] }), "teams.manage"),
    ).toBe(false);
    expect(can(actor({ role: "manager", isOwner: true }), "teams.manage")).toBe(false);
  });

  it("gives the owner everything, including season.reopen", () => {
    const owner = actor({ isOwner: true });
    for (const c of everyCapability) expect(can(owner, c)).toBe(true);
  });

  it("gives a super admin everything except season.reopen", () => {
    const sa = actor({ isSuperAdmin: true });
    for (const c of everyCapability) {
      expect(can(sa, c)).toBe(c !== "season.reopen");
    }
  });

  it("gives an ordinary admin exactly the capabilities granted", () => {
    const a = actor({ capabilities: ["results.enter", "news.manage"] });
    expect(can(a, "results.enter")).toBe(true);
    expect(can(a, "news.manage")).toBe(true);
    expect(can(a, "teams.manage")).toBe(false);
    for (const reserved of RESERVED_CAPABILITIES) expect(can(a, reserved)).toBe(false);
  });
});

describe("isAdmin", () => {
  it("is false for nobody and for a manager", () => {
    expect(isAdmin(null)).toBe(false);
    expect(isAdmin(actor({ role: "manager", isOwner: true }))).toBe(false);
  });

  it("is true for an owner, a super admin or an admin with any capability", () => {
    expect(isAdmin(actor({ isOwner: true }))).toBe(true);
    expect(isAdmin(actor({ isSuperAdmin: true }))).toBe(true);
    expect(isAdmin(actor({ capabilities: ["chat.read"] }))).toBe(true);
  });

  it("is false for an admin who holds nothing", () => {
    expect(isAdmin(actor())).toBe(false);
  });
});

describe("capability lists", () => {
  it("never lets a reserved capability be granted", () => {
    for (const reserved of RESERVED_CAPABILITIES) {
      expect(GRANTABLE_CAPABILITIES).not.toContain(reserved);
    }
  });

  it("labels every capability, and grantable plus reserved cover them all", () => {
    for (const c of everyCapability) expect(CAPABILITY_LABELS[c]).toBeTruthy();
    expect(new Set([...GRANTABLE_CAPABILITIES, ...RESERVED_CAPABILITIES])).toEqual(
      new Set(everyCapability),
    );
  });
});
