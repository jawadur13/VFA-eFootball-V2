"use client";

import { CircleOff, RotateCcw } from "lucide-react";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";

type StatusAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/**
 * The end of something, in place of a delete button.
 *
 * Clubs, players and managers are never deleted (D30) — an archived season has
 * to keep showing who played and who ran them. This takes them out of the
 * pickers without touching a single row of history.
 *
 * The database calls the state `retired` for all three, and for a player or a
 * manager that is exactly the right word: people retire. **A club does not.**
 * A club stops competing, and it can start again — VAR Team played three
 * straight seasons and then did not — so "Reinstate a retired club" describes
 * something that is not happening. Clubs say inactive.
 *
 * Only the wording differs. The stored value stays `retired` for all three,
 * which is why this is a lookup and not a migration.
 */
const WORDS = {
  retire: {
    end: "Retire",
    ending: "Retiring…",
    back: "Reinstate",
    ended: (label: string) => `${label} retired.`,
    returned: (label: string) => `${label} reinstated.`,
    question: (label: string) => `Retire ${label}?`,
    confirm: (noun: string) => `Retire ${noun}`,
    backQuestion: (label: string) => `Reinstate ${label}?`,
  },
  deactivate: {
    end: "Make inactive",
    ending: "Saving…",
    back: "Make active",
    ended: (label: string) => `${label} is now inactive.`,
    returned: (label: string) => `${label} is active again.`,
    question: (label: string) => `Make ${label} inactive?`,
    confirm: () => "Make inactive",
    backQuestion: (label: string) => `Make ${label} active again?`,
  },
} as const;

export type StatusVocabulary = keyof typeof WORDS;

/**
 * Both directions ask first and say what they do in words (spec A27): the
 * old Reinstate was a bare icon that ran on one tap, and "Make inactive" was
 * an Archive icon nobody read as "stop offering this club". Each toast offers
 * Undo, which is simply the other direction.
 */
export function StatusToggle({
  action,
  id,
  label,
  retired,
  noun,
  words = "retire",
}: {
  action: StatusAction;
  id: string;
  label: string;
  retired: boolean;
  noun: string;
  /** `deactivate` for clubs, which do not retire. Everything else retires. */
  words?: StatusVocabulary;
}) {
  const say = WORDS[words];

  function send(status: "active" | "retired") {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("status", status);
    return action({ error: null }, formData);
  }

  if (retired) {
    return (
      <ConfirmAction
        trigger={
          <Button variant="ghost" size="sm" aria-label={`${say.back} ${label}`}>
            <RotateCcw className="size-4" aria-hidden="true" />
            {say.back}
          </Button>
        }
        title={say.backQuestion(label)}
        body={`${label} is offered again when you build a new season. Nothing in the record changes.`}
        confirmLabel={say.back}
        pendingLabel="Saving…"
        destructive={false}
        onConfirm={() => send("active")}
        successMessage={say.returned(label)}
        undo={{ run: () => send("retired") }}
      />
    );
  }

  return (
    <ConfirmAction
      trigger={
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${say.end} ${label}`}
          className="text-fg-muted hover:text-danger"
        >
          <CircleOff className="size-4" aria-hidden="true" />
          {say.end}
        </Button>
      }
      title={say.question(label)}
      body={`${label} stops being offered when you build a new season, but every result, statistic and archived season keeps them exactly as they were. Reversible at any time.`}
      confirmLabel={say.confirm(noun)}
      pendingLabel={say.ending}
      onConfirm={() => send("retired")}
      successMessage={say.ended(label)}
      undo={{ run: () => send("active") }}
    />
  );
}
