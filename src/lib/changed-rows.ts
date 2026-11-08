/**
 * Pure helpers behind `useChangedRows`: a baseline of saved values, the values
 * being edited, and which ids differ between them.
 */
export type Equal<T> = (a: T, b: T) => boolean;

export const defaultEqual = <T,>(a: T, b: T) => Object.is(a, b);

/** Ids whose edited value differs from the baseline (or that are new), in key order. */
export function changedIds<T>(
  baseline: Record<string, T>,
  values: Record<string, T>,
  equal: Equal<T> = defaultEqual,
): string[] {
  return Object.keys(values).filter(
    (id) => !Object.prototype.hasOwnProperty.call(baseline, id) || !equal(baseline[id], values[id]),
  );
}

/** `values` with one id replaced, as a new object. */
export function setRow<T>(values: Record<string, T>, id: string, value: T): Record<string, T> {
  return { ...values, [id]: value };
}

/** The baseline with one id's current value accepted as saved. */
export function commitRow<T>(
  baseline: Record<string, T>,
  values: Record<string, T>,
  id: string,
): Record<string, T> {
  if (!Object.prototype.hasOwnProperty.call(values, id)) return baseline;
  return { ...baseline, [id]: values[id] };
}
