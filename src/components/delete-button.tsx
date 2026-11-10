"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";

type ActionResult = { error: string | null };
type DeleteAction = (
  prev: ActionResult,
  formData: FormData,
) => Promise<ActionResult>;

const initial: ActionResult = { error: null };

/**
 * Generic delete button with a confirmation dialog, built on ConfirmAction.
 * Pass a server action that reads `id` (and any `fields`) from FormData.
 */
export function DeleteButton({
  action,
  id,
  label,
  description,
  fields,
  confirmPhrase,
  successMessage,
}: {
  action: DeleteAction;
  id: string;
  label: string;
  description?: string;
  /** Extra hidden inputs the action needs (e.g. `slug`). */
  fields?: Record<string, string>;
  /** When set, Delete stays disabled until this is typed (case-insensitive). */
  confirmPhrase?: string;
  successMessage?: string;
}) {
  function onConfirm() {
    const formData = new FormData();
    formData.set("id", id);
    for (const [k, v] of Object.entries(fields ?? {})) formData.set(k, v);
    return action(initial, formData);
  }

  return (
    <ConfirmAction
      trigger={
        // Icon and word (spec A27): a bare bin is easy to mistake for something
        // else in a row of icons. The name says which row, and starts with
        // the visible word so voice control finds it.
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Delete ${label}`}
          className="text-fg-muted hover:text-danger"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Delete
        </Button>
      }
      title={`Delete ${label}?`}
      body={description ?? "This action cannot be undone."}
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      phrase={confirmPhrase}
      onConfirm={onConfirm}
      successMessage={successMessage}
    />
  );
}
