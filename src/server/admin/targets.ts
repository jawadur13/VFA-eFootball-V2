/**
 * Which account an admin action is really about (audit SEC-2, L5).
 *
 * The admin forms name their target by a row id. Everything else about the
 * target — whose login it is, what kind of account it is — is read back from
 * the database, never taken from the form, so a forged field cannot point a
 * password reset or a deletion at somebody else.
 */

type Role = "admin" | "manager";

/** A `managers` row joined to its profile: `profile_id, profiles!inner(role)`. */
export type ManagerTargetRow = {
  profile_id: string;
  profiles: { role: Role } | null;
};

/**
 * The login behind a manager row, or why it cannot be edited as a manager.
 * A `managers.manage` admin may only reach manager accounts.
 */
export function managerTargetProfile(
  row: ManagerTargetRow | null,
): { profileId: string } | { error: string } {
  if (!row) return { error: "That manager no longer exists." };
  if (row.profiles?.role !== "manager") {
    return { error: "Only manager accounts can be edited here." };
  }
  return { profileId: row.profile_id };
}

/** Why an account cannot be managed from the admins page, or null if it can. */
export function adminTargetError(target: { role: Role } | null): string | null {
  if (!target) return "Account not found.";
  if (target.role !== "admin") return "That account is not an admin.";
  return null;
}
