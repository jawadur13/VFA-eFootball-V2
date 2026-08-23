/**
 * What actually changed between `before` and `after`.
 *
 * The raw JSON of both is unreadable at a glance — most of it is the fields
 * that stayed the same. This keeps the ones that differ, which is the whole
 * question anyone opens an audit entry to answer.
 */
export type FieldChange = { field: string; before: unknown; after: unknown };

export function diffFields(before: unknown, after: unknown): FieldChange[] {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

  if (!isRecord(before) && !isRecord(after)) return [];

  const a = isRecord(before) ? before : {};
  const b = isRecord(after) ? after : {};
  const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();

  const changes: FieldChange[] = [];
  for (const field of fields) {
    // JSON compare: these came out of jsonb, so there is nothing in them that
    // does not round-trip, and it catches nested objects that === would not.
    if (JSON.stringify(a[field]) === JSON.stringify(b[field])) continue;
    changes.push({ field, before: a[field], after: b[field] });
  }
  return changes;
}
