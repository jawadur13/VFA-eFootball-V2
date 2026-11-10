/**
 * The success message a form action shows: fixed text, or text built from the
 * form that was submitted ("Match moved to Round 2."). Used by the shared
 * `useToastAction` hook; kept here so it is tested without React.
 */
export type SuccessMessage = string | ((formData: FormData) => string);

export function successText(message: SuccessMessage | undefined, formData: FormData): string | null {
  if (message === undefined) return null;
  return typeof message === "function" ? message(formData) : message;
}
