"use client";

import { createFilterMemory } from "./filter-memory";

/** This device's remembered filters (src/lib/filter-memory.ts), bound to localStorage. */
export const filterMemory = createFilterMemory({
  storage: () => (typeof localStorage === "undefined" ? null : localStorage),
});
