import "server-only";

import { redirect } from "next/navigation";
import { authedClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

/**
 * Who is asking, and what may they do.
 *
 * The database is the authority (RLS + has_capability); these helpers are the
 * fast rejection and the source of truth for what the UI shows, so an admin
 * never sees a control they cannot use.
 * Spec: docs/audit/11-spec-admin-permissions.md.
 */

export type AdminCapability = Database["public"]["Enums"]["admin_capability"];
export type UserRole = Database["public"]["Enums"]["user_role"];

export type Actor = {
  id: string;
  role: UserRole;
  displayName: string;
  avatarUrl: string | null;
  isOwner: boolean;
  isSuperAdmin: boolean;
  capabilities: AdminCapability[];
};

/** Capabilities no ordinary admin can ever be granted (D35/D37). */
export const RESERVED_CAPABILITIES: AdminCapability[] = [
  "season.close",
  "season.reopen",
  "admins.manage",
];

/** Everything an owner or super admin may hand out on the /admin/admins screen. */
export const GRANTABLE_CAPABILITIES: AdminCapability[] = [
  "teams.manage",
  "players.manage",
  "managers.manage",
  "competitions.manage",
  "fixtures.manage",
  "results.enter",
  "gameweeks.manage",
  "standings.resolve",
  "standings.adjust",
  "news.manage",
  "rules.manage",
  "season.manage",
  "chat.read",
];

export const CAPABILITY_LABELS: Record<AdminCapability, string> = {
  "teams.manage": "Manage clubs",
  "players.manage": "Manage players",
  "managers.manage": "Manage managers",
  "competitions.manage": "Configure competitions",
  "fixtures.manage": "Build fixtures & brackets",
  "results.enter": "Enter results",
  "gameweeks.manage": "Manage Gameweeks",
  "standings.resolve": "Resolve level standings",
  "standings.adjust": "Adjust points",
  "news.manage": "Publish news",
  "rules.manage": "Edit the rulebook",
  "season.manage": "Create & export seasons",
  "chat.read": "Read the assistant's log",
  "season.close": "Close a season",
  "season.reopen": "Reopen a closed season",
  "admins.manage": "Manage admin accounts",
};

/** The signed-in actor, or null. Validates the token with Supabase. */
export async function getActor(): Promise<Actor | null> {
  const supabase = await authedClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, display_name, avatar_url, is_owner, is_super_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) return null;

  let capabilities: AdminCapability[] = [];
  if (profile.role === "admin") {
    const { data: rows } = await supabase
      .from("admin_capabilities")
      .select("capability")
      .eq("profile_id", user.id);
    capabilities = (rows ?? []).map((r) => r.capability);
  }

  return {
    id: profile.id,
    role: profile.role,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    isOwner: profile.is_owner,
    isSuperAdmin: profile.is_super_admin,
    capabilities,
  };
}

/**
 * Does this actor hold a capability? Mirrors public.has_capability() exactly —
 * owner holds everything, super admins hold everything except season.reopen.
 */
export function can(actor: Actor | null, capability: AdminCapability): boolean {
  if (!actor || actor.role !== "admin") return false;
  if (actor.isOwner) return true;
  if (actor.isSuperAdmin) return capability !== "season.reopen";
  return actor.capabilities.includes(capability);
}

/** True when the actor may reach the admin area at all. */
export function isAdmin(actor: Actor | null): boolean {
  return Boolean(
    actor &&
      actor.role === "admin" &&
      (actor.isOwner || actor.isSuperAdmin || actor.capabilities.length > 0),
  );
}

export async function requireUser(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  return actor;
}

export async function requireAdmin(): Promise<Actor> {
  const actor = await requireUser();
  if (!isAdmin(actor)) redirect("/");
  return actor;
}

export async function requireManager(): Promise<Actor> {
  const actor = await requireUser();
  if (actor.role !== "manager") redirect("/");
  return actor;
}

/**
 * Guard for a specific action. Every admin server action starts with this, so a
 * missing capability fails before the request reaches the database — and RLS
 * still refuses independently if this is ever forgotten.
 */
export async function requireCapability(capability: AdminCapability): Promise<Actor> {
  const actor = await requireAdmin();
  if (!can(actor, capability)) {
    throw new Error(
      `You do not have permission to ${CAPABILITY_LABELS[capability].toLowerCase()}.`,
    );
  }
  return actor;
}

/** The manager row owned by this actor, if any. */
export async function currentManagerId(actor: Actor): Promise<string | null> {
  if (actor.role !== "manager") return null;
  const supabase = await authedClient();
  const { data } = await supabase
    .from("managers")
    .select("id")
    .eq("profile_id", actor.id)
    .maybeSingle();
  return data?.id ?? null;
}
