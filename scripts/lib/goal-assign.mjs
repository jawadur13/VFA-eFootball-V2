/**
 * The goal-assignment logic lives in `src/lib/goal-assign.ts` so it is
 * typechecked, linted and tested with the app. This re-export keeps the import
 * scripts working unchanged (Node strips the types when it loads the .ts).
 */
export * from "../../src/lib/goal-assign.ts";
