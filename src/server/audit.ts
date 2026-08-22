import "server-only";

import { serviceClient } from "@/server/db";
import type { Actor } from "@/server/auth";

/**
 * Append-only record of who changed what (D42).
 *
 * With several admins, an irreversible season close and an owner-only reopen,
 * "who changed that score?" is a real question. `audit_log` is not writable by
 * `authenticated` at all, so entries go through the service client.
 *
 * Auditing must never break the action it describes: a failure here is logged
 * to the server console and swallowed.
 */
export type AuditEntry = {
  action: string;                       // 'match.result.save', 'season.close', …
  entity: string;                       // table or domain object
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
};

export async function writeAudit(actor: Actor, entry: AuditEntry): Promise<void> {
  try {
    const supabase = serviceClient();
    const { error } = await supabase.from("audit_log").insert({
      actor_id: actor.id,
      actor_name: actor.displayName,
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entityId ?? null,
      before: (entry.before ?? null) as never,
      after: (entry.after ?? null) as never,
    });
    if (error) console.error("audit log:", error.message);
  } catch (error) {
    console.error("audit log:", error instanceof Error ? error.message : error);
  }
}
