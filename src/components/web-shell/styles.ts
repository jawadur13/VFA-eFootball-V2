import { cn } from "@/lib/utils";

/** A link inside a menu panel or the drawer's pinned rows. */
export const panelLink = (active: boolean) =>
  cn(
    "rounded-lg transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    active ? "bg-bg-hover text-fg" : "text-fg-body hover:bg-bg-hover hover:text-fg",
  );
