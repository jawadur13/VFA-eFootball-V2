import { describe, expect, it } from "vitest";
import { adminTargetError, managerTargetProfile } from "./targets";

describe("managerTargetProfile", () => {
  it("takes the profile id from the stored manager row", () => {
    expect(
      managerTargetProfile({ profile_id: "p-1", profiles: { role: "manager" } }),
    ).toEqual({ profileId: "p-1" });
  });

  it("refuses a manager row that does not exist", () => {
    expect(managerTargetProfile(null)).toEqual({ error: "That manager no longer exists." });
  });

  it("refuses a managers row whose login is an admin (SEC-2)", () => {
    expect(
      managerTargetProfile({ profile_id: "p-2", profiles: { role: "admin" } }),
    ).toEqual({ error: "Only manager accounts can be edited here." });
  });

  it("refuses a row whose profile could not be read", () => {
    expect(managerTargetProfile({ profile_id: "p-3", profiles: null })).toEqual({
      error: "Only manager accounts can be edited here.",
    });
  });
});

describe("adminTargetError", () => {
  it("accepts an admin account", () => {
    expect(adminTargetError({ role: "admin" })).toBeNull();
  });

  it("refuses a missing account", () => {
    expect(adminTargetError(null)).toBe("Account not found.");
  });

  it("refuses a manager account (L5)", () => {
    expect(adminTargetError({ role: "manager" })).toBe("That account is not an admin.");
  });
});
