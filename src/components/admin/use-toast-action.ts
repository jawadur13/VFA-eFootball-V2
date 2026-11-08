"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/server/admin/shared";
import { successText, type SuccessMessage } from "@/lib/fixture-feedback";

const initial: ActionResult = { error: null };

/**
 * A form action that says how it went (spec A8, X3). The one copy — the
 * Fixtures tab, the match page and the awards page used to keep their own.
 *
 * On success it toasts `success` (a string, or a function of the submitted
 * form for a message that counts something). On failure the error is returned
 * so the form can show it beside the control that failed; pass
 * `{ errorToast: false }` when the form does, so it is not said twice.
 *
 * The toast is raised from inside the action, not from an effect watching
 * `pending`: a save often changes the props a form is keyed on, and the
 * remount would drop an effect-raised toast before it ever ran.
 */
export function useToastAction(
  fn: (prev: ActionResult, formData: FormData) => Promise<ActionResult>,
  success?: SuccessMessage,
  { errorToast = true }: { errorToast?: boolean } = {},
) {
  const [state, action, pending] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      // No catch: a thrown action (or a redirect) behaves as it always did.
      const result = await fn(prev, formData);
      if (result.error) {
        if (errorToast) toast.error(result.error);
      } else {
        const text = successText(success, formData);
        if (text) toast.success(text);
      }
      return result;
    },
    initial,
  );
  return [action, pending, state.error] as const;
}
