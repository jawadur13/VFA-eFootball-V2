/**
 * Reading `docs/S08/Season 8 Web Database.xlsx`.
 *
 * Two jobs, and the second is the one that matters.
 *
 * **1 · Open an xlsx without a dependency.** The file is a zip of XML. Sheets
 * and shared strings are all this needs, so a hundred lines beats adding a
 * library to the project for one import.
 *
 * **2 · Undo what the spreadsheet did to the scores.** A score typed as `2-3`
 * was read as the 2nd of March and stored as the number **46083**. Ninety of
 * the 132 league scores are dates. Scores containing a zero — `0-0`, `0-2` —
 * survived as text, which is why two rows in five look perfectly fine and
 * nothing ever errors.
 *
 * Decoding is exact and reversible: serial → date → `day-month`. It was
 * checked against the old site's published rendering of the same sheet, 132 of
 * 132, before a line of the importer was written. Anything this cannot read is
 * thrown rather than guessed.
 */
import zlib from "node:zlib";
import { readFileSync } from "node:fs";

// --- the smallest xlsx reader that works ------------------------------------

/** Central-directory walk. Only stored and deflated entries exist here. */
function unzip(buffer) {
  const files = new Map();
  const end = buffer.lastIndexOf(Buffer.from("PK\x05\x06", "binary"));
  if (end === -1) throw new Error("not a zip file");

  let at = buffer.readUInt32LE(end + 16);
  const count = buffer.readUInt16LE(end + 10);

  for (let i = 0; i < count; i++) {
    const nameLength = buffer.readUInt16LE(at + 28);
    const extraLength = buffer.readUInt16LE(at + 30);
    const commentLength = buffer.readUInt16LE(at + 32);
    const method = buffer.readUInt16LE(at + 10);
    const size = buffer.readUInt32LE(at + 20);
    const name = buffer.toString("utf8", at + 46, at + 46 + nameLength);
    const localAt = buffer.readUInt32LE(at + 42);

    const localName = buffer.readUInt16LE(localAt + 26);
    const localExtra = buffer.readUInt16LE(localAt + 28);
    const start = localAt + 30 + localName + localExtra;
    const raw = buffer.subarray(start, start + size);

    files.set(name, method === 0 ? raw : zlib.inflateRawSync(raw));
    at += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

/**
 * Every `<tag …>…</tag>` **and** every `<tag …/>`, in order.
 *
 * The self-closing case is why this is hand-written. An empty styled cell is
 * `<c r="C1" s="18"/>`, and a matcher that only hunts for a closing tag runs
 * straight past it to the *next* cell's `</c>` — swallowing that cell and
 * shifting every value after it along the row. It produced a sheet where Round
 * 21's scores read "6", "11", "8": style indices wearing a score's clothes.
 */
const between = (xml, tag) => {
  const out = [];
  const open = new RegExp(`<${tag}(\\s[^>]*?)?(/)?>`, "g");
  let m;
  while ((m = open.exec(xml))) {
    const attrs = m[1] ?? "";
    if (m[2]) {
      out.push({ attrs, body: "" });
      continue;
    }
    const close = xml.indexOf(`</${tag}>`, open.lastIndex);
    if (close === -1) break;
    out.push({ attrs, body: xml.slice(open.lastIndex, close) });
    open.lastIndex = close + tag.length + 3;
  }
  return out;
};

const attr = (attrs, name) => (attrs.match(new RegExp(`${name}="([^"]*)"`)) ?? [])[1];

const unescape = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

const columnNumber = (ref) => {
  let n = 0;
  for (const ch of ref.replace(/[0-9]/g, "")) n = n * 26 + ch.charCodeAt(0) - 64;
  return n;
};

/** `{ "Sheet name": [ [cell, cell, …], … ] }` — every cell a trimmed string. */
export function readWorkbook(path) {
  const files = unzip(readFileSync(path));
  const text = (name) => files.get(name)?.toString("utf8") ?? "";

  const shared = between(text("xl/sharedStrings.xml"), "si").map(({ body }) =>
    between(body, "t")
      .map((t) => unescape(t.body))
      .join(""),
  );

  const rels = new Map(
    [...text("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s[^>]*>/g)].map(
      (m) => [attr(m[0], "Id"), attr(m[0], "Target")],
    ),
  );

  const book = {};
  for (const m of text("xl/workbook.xml").matchAll(/<sheet\s[^>]*>/g)) {
    const name = unescape(attr(m[0], "name"));
    const target = rels.get(attr(m[0], "r:id")).replace(/^\/?(xl\/)?/, "");
    const sheet = text(`xl/${target}`);

    book[name] = between(sheet, "row").map(({ body }) => {
      const cells = new Map();
      for (const c of between(body, "c")) {
        const ref = attr(c.attrs, "r") ?? "A1";
        const type = attr(c.attrs, "t");
        const v = between(c.body, "v")[0];
        let value = "";
        if (type === "s" && v) value = shared[Number(v.body)] ?? "";
        else if (type === "inlineStr")
          value = between(c.body, "t")
            .map((t) => unescape(t.body))
            .join("");
        else if (v) value = unescape(v.body);
        cells.set(columnNumber(ref), value.trim());
      }
      const width = Math.max(0, ...cells.keys());
      return Array.from({ length: width }, (_, i) => cells.get(i + 1) ?? "");
    });
  }
  return book;
}

// --- and the part that matters ---------------------------------------------

const EPOCH = Date.UTC(1899, 11, 30);

/**
 * A score, however the spreadsheet mangled it.
 *
 * Returns `{ home, away }`, or null for a fixture with no result yet. Throws
 * on anything it cannot read, because a silently skipped result is a wrong
 * league table.
 */
export function parseScore(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return null;

  const plain = value.match(/^(\d+)\s*[-–]\s*(\d+)$/);
  if (plain) return { home: Number(plain[1]), away: Number(plain[2]) };

  // A date. `2-3` became the 2nd of March; day and month are the two numbers.
  if (/^\d+(\.\d+)?$/.test(value)) {
    const serial = Math.round(Number(value));
    if (serial > 20000 && serial < 60000) {
      const d = new Date(EPOCH + serial * 86400000);
      return { home: d.getUTCDate(), away: d.getUTCMonth() + 1 };
    }
  }

  throw new Error(`cannot read "${value}" as a score`);
}

/**
 * The fixtures of one result sheet, in order, grouped by their block heading.
 *
 * A block is a row with an empty first cell and a label in the second —
 * "Round 7", "Semi Final Leg 2". A fixture is a row with clubs either side of
 * the score. Anything carried in the columns beyond the third is handed back
 * untouched: that is where the two supermatches live.
 */
export function readFixtures(rows) {
  const out = [];
  let block = null;

  for (const row of rows) {
    const cells = row.map((c) => c.trim());
    if (!cells.some(Boolean)) continue;

    if (!cells[0] && cells[1]) {
      block = cells[1];
      continue;
    }
    if (cells[0] && cells[2]) {
      out.push({
        block,
        home: cells[0],
        away: cells[2],
        score: parseScore(cells[1]),
        extra: cells.slice(3).filter(Boolean),
      });
    }
  }
  return out;
}
