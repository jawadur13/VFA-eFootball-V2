import type { Database } from "@/lib/database.types";

type CompetitionCode = Database["public"]["Enums"]["competition_code"];

/**
 * Per-competition presentation metadata: accent token (from the design system),
 * a text-color utility class, and the bundled logo path in /public/logos.
 * Keyed by competition code so it's stable regardless of slug.
 */
export const COMPETITION_META: Record<
  CompetitionCode,
  { accentVar: string; textClass: string; logo: string; short: string }
> = {
  VPL: {
    accentVar: "var(--comp-vpl)",
    textClass: "text-comp-vpl",
    logo: "/logos/VFA_Premier_League_logo.webp",
    short: "Premier League",
  },
  VCL: {
    accentVar: "var(--comp-vcl)",
    textClass: "text-comp-vcl",
    logo: "/logos/VFA_Champions_League_logo.webp",
    short: "Champions League",
  },
  VCC: {
    accentVar: "var(--comp-vcc)",
    textClass: "text-comp-vcc",
    logo: "/logos/VFA_Crown_Cup_logo.webp",
    short: "Crown Cup",
  },
  VSS: {
    accentVar: "var(--comp-vss)",
    textClass: "text-comp-vss",
    logo: "/logos/VFA_Super_Shield_logo.webp",
    short: "Super Shield",
  },
};

export const FORMAT_LABEL: Record<
  Database["public"]["Enums"]["competition_format"],
  string
> = {
  round_robin: "League",
  swiss_ko: "Swiss + Knockout",
  groups_ko: "Groups + Knockout",
  knockout: "Knockout",
};

/** Initials fallback for a crest when a team has no logo. */
export function teamInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/** W / D / L outcome for a team in a played match (from its own perspective). */
export type Outcome = "W" | "D" | "L";
export function outcome(gf: number, ga: number): Outcome {
  if (gf > ga) return "W";
  if (gf < ga) return "L";
  return "D";
}
