"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { seasonHeadingTag } from "@/lib/season-heading";

/** The season name: the page's h1, unless the page below has an h1 of its own. */
const CLASS = "text-title font-display break-words text-fg sm:text-display";

export function SeasonTitle({ name }: { name: string }) {
  const tag = seasonHeadingTag(useSelectedLayoutSegments());
  return tag === "h1" ? <h1 className={CLASS}>{name}</h1> : <p className={CLASS}>{name}</p>;
}
