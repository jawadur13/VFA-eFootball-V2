/**
 * Reading a squad list the way it actually arrives.
 *
 * An auction produces a list, and the list comes from wherever the auction
 * happened: a spreadsheet column, a Discord message, a Google Sheet, something
 * typed by hand at 1am. Being strict about the format would mean asking
 * somebody to reformat sixteen lists before they could use the screen, which
 * is the work this was supposed to remove.
 *
 * So there is one rule — **one player per line** — and everything else is
 * recognised rather than required:
 *
 *   Erling Haaland
 *   Erling Haaland, FW, 9
 *   9, Erling Haaland, FW
 *   Erling Haaland | 9
 *   1. Erling Haaland	FW	9
 *
 * A field of two or three letters that is a position is a position; a field
 * that is only digits between 1 and 99 is a shirt number; the longest thing
 * left is the name. Blank lines, list numbering and stray quotes go away.
 *
 * Pure, so every one of those shapes is a test rather than a hope.
 */

export type ParsedPlayer = {
  name: string;
  position: Position | null;
  jersey: number | null;
  /** The line it came from, so a preview can show what it was reading. */
  source: string;
};

export type Position = "GK" | "DF" | "MF" | "FW";

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

/** Spellings a list might use for a position, beyond the four codes. */
const SYNONYMS: Record<string, Position> = {
  gk: "GK",
  g: "GK",
  goalkeeper: "GK",
  keeper: "GK",
  df: "DF",
  d: "DF",
  def: "DF",
  defender: "DF",
  cb: "DF",
  lb: "DF",
  rb: "DF",
  mf: "MF",
  m: "MF",
  mid: "MF",
  midfielder: "MF",
  cm: "MF",
  cdm: "MF",
  cam: "MF",
  fw: "FW",
  f: "FW",
  st: "FW",
  cf: "FW",
  striker: "FW",
  forward: "FW",
  lw: "FW",
  rw: "FW",
};

function asPosition(field: string): Position | null {
  const key = field.toLowerCase().replace(/[^a-z]/g, "");
  if (!key) return null;
  const found = SYNONYMS[key];
  if (found) return found;
  const upper = field.toUpperCase().replace(/[^A-Z]/g, "") as Position;
  return POSITIONS.includes(upper) ? upper : null;
}

function asJersey(field: string): number | null {
  if (!/^\d{1,2}$/.test(field.trim())) return null;
  const value = Number(field);
  return value >= 1 && value <= 99 ? value : null;
}

/**
 * List numbering, and only list numbering.
 *
 * `1. Haaland` and `12) Haaland` are numbered lines. `9 Haaland` is not —
 * that is a shirt number, and stripping it would lose it. So a bare number is
 * only removed when punctuation marks it as a list.
 */
function stripNumbering(line: string): string {
  return line.replace(/^\s*\d{1,3}\s*[.)\]]\s+/, "");
}

export function parseSquadList(text: string): ParsedPlayer[] {
  const out: ParsedPlayer[] = [];
  const seen = new Set<string>();

  for (const raw of (text ?? "").split(/\r?\n/)) {
    const line = stripNumbering(raw).trim();
    if (!line) continue;
    // A header row from a spreadsheet, which nobody means to import.
    if (/^(name|player|players)\b/i.test(line) && !/[,\t|]/.test(line) === false) {
      const fields = line.split(/[,\t|]/).map((f) => f.trim().toLowerCase());
      if (
        fields.every((f) =>
          ["name", "player", "position", "pos", "no", "number", "shirt", ""].includes(f),
        )
      ) {
        continue;
      }
    }

    const fields = line
      .split(/[,\t|;]+/)
      .map((field) => field.replace(/^["'\s]+|["'\s]+$/g, ""))
      .filter(Boolean);

    if (fields.length === 0) continue;

    let position: Position | null = null;
    let jersey: number | null = null;
    const rest: string[] = [];

    for (const field of fields) {
      if (position === null && field.length <= 12 && asPosition(field)) {
        position = asPosition(field);
        continue;
      }
      if (jersey === null && asJersey(field) !== null) {
        jersey = asJersey(field);
        continue;
      }
      rest.push(field);
    }

    /*
      What is left is the name. Where a single field held everything —
      "9 Erling Haaland FW" with no separators — the number and position are
      pulled off the ends rather than left in the name.
    */
    let name = rest.join(" ").replace(/\s+/g, " ").trim();

    if (rest.length === 1 && /\s/.test(name)) {
      const words = name.split(" ");
      if (jersey === null && asJersey(words[0]) !== null) {
        jersey = asJersey(words[0]);
        words.shift();
      }
      if (jersey === null && asJersey(words[words.length - 1]) !== null) {
        jersey = asJersey(words[words.length - 1]);
        words.pop();
      }
      if (position === null && words.length > 1 && asPosition(words[words.length - 1])) {
        position = asPosition(words[words.length - 1]);
        words.pop();
      }
      if (position === null && words.length > 1 && asPosition(words[0])) {
        position = asPosition(words[0]);
        words.shift();
      }
      name = words.join(" ").trim();
    }

    if (!name) continue;

    // The same name twice in one list is a slip in the list, not two players.
    const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({ name, position, jersey, source: raw.trim() });
  }

  return out;
}
