"use client";

import { createContext } from "react";

/**
 * Small crest copies for this page (`getCrestThumbs`), by the crest's URL.
 * Empty where no layout provides them: the badges then use the originals.
 */
export const CrestThumbs = createContext<Readonly<Record<string, string>>>({});

export function CrestThumbsProvider({
  thumbs,
  children,
}: {
  thumbs: Record<string, string>;
  children: React.ReactNode;
}) {
  return <CrestThumbs.Provider value={thumbs}>{children}</CrestThumbs.Provider>;
}
