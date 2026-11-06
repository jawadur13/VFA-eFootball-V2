/**
 * The markdown subset the shared editor writes and the site renders (spec 08 §4).
 *
 * This is a parser for a deliberately small grammar rather than a full markdown
 * implementation, for one reason: **there is no HTML path at all**. Nothing here
 * ever produces a string of markup, so stored XSS is impossible by construction
 * rather than by remembering to disable a flag. `<script>` in a rule point is
 * text, because `<` is text.
 *
 * Two feature levels share one grammar:
 *
 * | | Rulebook point | News article |
 * |---|---|---|
 * | inline | bold · italic · link | the same |
 * | blocks | paragraphs | + heading · list · quote · image |
 *
 * The rulebook stays inline-only because the tree already supplies structure —
 * a heading inside a numbered point would fight the numbering.
 */

export type Inline =
  | { type: "text"; value: string }
  | { type: "bold"; children: Inline[] }
  | { type: "italic"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type Block =
  | { type: "paragraph"; children: Inline[] }
  | { type: "heading"; level: 2 | 3; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "quote"; children: Inline[] }
  | { type: "image"; src: string; alt: string }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] };

/** `| a | b |` → ["a", "b"]: the outer pipes are optional, cells are trimmed. */
function tableCells(line: string): string[] {
  let inner = line.trim();
  if (inner.startsWith("|")) inner = inner.slice(1);
  if (inner.endsWith("|")) inner = inner.slice(0, -1);
  return inner.split("|").map((cell) => cell.trim());
}

/** The `|---|:--:|` line that turns a pipe line above it into a table header. */
const TABLE_SEPARATOR = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/;

export type LinkKind = "internal" | "external";

/**
 * Decide what a link target is, or refuse it.
 *
 * Only site-relative paths, in-page anchors and http(s) are allowed — which
 * rules out `javascript:`, `data:` and every other scheme without needing a
 * blocklist to stay current.
 */
/**
 * The href as a browser will read it: browsers drop tab, newline and other
 * control characters from a URL before parsing, so a slash, tab, slash prefix
 * navigates as `//evil.com`. What is checked and what is rendered must be this string.
 */
export function cleanHref(href: string): string {
  return href.replace(/[\x00-\x1f\x7f]/g, "").trim();
}

export function classifyHref(
  href: string,
  options: { internalOnly?: boolean } = {},
): LinkKind | null {
  const trimmed = cleanHref(href);
  if (trimmed.length === 0) return null;
  // Protocol-relative, and its backslash spellings: browsers read `/\evil.com`
  // and `\\evil.com` as `//evil.com`. Any leading backslash is refused.
  if (/^\/[/\\]/.test(trimmed) || trimmed.startsWith("\\")) return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return "internal";
  if (options.internalOnly) return null;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return "external";
  return null;
}

const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char);

/**
 * Inline marks, innermost-first.
 *
 * `**bold**`, `*italic*`, `_italic_` and `[text](/path)`. A backslash escapes
 * the next character, so a rule can say `\*not italic\*`. Underscore only opens
 * an emphasis at a word boundary, so `snake_case_names` survives intact.
 */
export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let buffer = "";

  const flush = () => {
    if (buffer.length > 0) {
      out.push({ type: "text", value: buffer });
      buffer = "";
    }
  };

  let i = 0;
  while (i < source.length) {
    const char = source[i];

    if (char === "\\" && i + 1 < source.length) {
      buffer += source[i + 1];
      i += 2;
      continue;
    }

    if (char === "*" && source[i + 1] === "*") {
      const close = source.indexOf("**", i + 2);
      if (close > i + 2) {
        flush();
        out.push({ type: "bold", children: parseInline(source.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }

    if (char === "*" || char === "_") {
      const boundaryOk = char === "*" || !isWord(source[i - 1]);
      if (boundaryOk) {
        const close = source.indexOf(char, i + 1);
        const closesAtBoundary =
          close > i + 1 && (char === "*" || !isWord(source[close + 1]));
        if (closesAtBoundary) {
          flush();
          out.push({ type: "italic", children: parseInline(source.slice(i + 1, close)) });
          i = close + 1;
          continue;
        }
      }
    }

    if (char === "[") {
      const closeText = source.indexOf("]", i + 1);
      if (closeText !== -1 && source[closeText + 1] === "(") {
        const closeHref = source.indexOf(")", closeText + 2);
        if (closeHref !== -1) {
          const href = source.slice(closeText + 2, closeHref);
          const text = source.slice(i + 1, closeText);
          if (classifyHref(href)) {
            flush();
            out.push({
              type: "link",
              href: cleanHref(href),
              children: parseInline(text.length > 0 ? text : href),
            });
            i = closeHref + 1;
            continue;
          }
          // A target we will not follow degrades to its own text rather than
          // vanishing, so the admin can see what they typed.
          buffer += text;
          i = closeHref + 1;
          continue;
        }
      }
    }

    buffer += char;
    i += 1;
  }

  flush();
  return out;
}

const IMAGE = /^!\[([^\]]*)\]\(([^)]+)\)$/;

/**
 * Block structure. `rich` is off for rulebook points, which are paragraphs and
 * nothing else.
 */
export function parseMarkdown(source: string, rich = false): Block[] {
  const blocks: Block[] = [];
  const lines = source.replaceAll("\r\n", "\n").split("\n");

  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ").trim();
    paragraph = [];
    if (text.length > 0) blocks.push({ type: "paragraph", children: parseInline(text) });
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      flushParagraph();
      i += 1;
      continue;
    }

    if (rich) {
      const image = IMAGE.exec(trimmed);
      if (image && classifyHref(image[2])) {
        flushParagraph();
        blocks.push({ type: "image", alt: image[1], src: cleanHref(image[2]) });
        i += 1;
        continue;
      }

      const heading = /^(#{2,3})\s+(.*)$/.exec(trimmed);
      if (heading) {
        flushParagraph();
        blocks.push({
          type: "heading",
          level: heading[1].length === 2 ? 2 : 3,
          children: parseInline(heading[2]),
        });
        i += 1;
        continue;
      }

      if (trimmed.startsWith("> ")) {
        flushParagraph();
        const quote: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith("> ")) {
          quote.push(lines[i].trim().slice(2));
          i += 1;
        }
        blocks.push({ type: "quote", children: parseInline(quote.join(" ")) });
        continue;
      }

      // A table: a pipe line, then a separator line, then pipe lines until one
      // isn't. Every row is cut or padded to the header's width so a stray
      // pipe can't shift a column.
      if (
        trimmed.startsWith("|") &&
        i + 1 < lines.length &&
        TABLE_SEPARATOR.test(lines[i + 1].trim())
      ) {
        flushParagraph();
        const header = tableCells(trimmed).map(parseInline);
        const width = header.length;
        const rows: Inline[][][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          const cells = tableCells(lines[i]).slice(0, width);
          while (cells.length < width) cells.push("");
          rows.push(cells.map(parseInline));
          i += 1;
        }
        blocks.push({ type: "table", header, rows });
        continue;
      }

      const bullet = /^[-*]\s+(.*)$/.exec(trimmed);
      const ordered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
      if (bullet || ordered) {
        flushParagraph();
        const isOrdered = Boolean(ordered);
        const items: Inline[][] = [];
        while (i < lines.length) {
          const candidate = lines[i].trim();
          const match = isOrdered
            ? /^\d+[.)]\s+(.*)$/.exec(candidate)
            : /^[-*]\s+(.*)$/.exec(candidate);
          if (!match) break;
          items.push(parseInline(match[1]));
          i += 1;
        }
        blocks.push({ type: "list", ordered: isOrdered, items });
        continue;
      }
    }

    paragraph.push(trimmed);
    i += 1;
  }

  flushParagraph();
  return blocks;
}

/** Every link target in a document, for validation on save. */
export function collectLinks(source: string): string[] {
  const out: string[] = [];
  const pattern = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) out.push(match[1].trim());
  return out;
}

/**
 * Link targets the renderer would refuse. Returned rather than thrown so a save
 * action can name them all at once instead of one per attempt.
 */
export function invalidLinks(source: string): string[] {
  return collectLinks(source).filter((href) => classifyHref(href) === null);
}

/** Plain text, for excerpts, search and meta descriptions. */
export function markdownToText(source: string, rich = false): string {
  const strip = (nodes: Inline[]): string =>
    nodes
      .map((node) => (node.type === "text" ? node.value : strip(node.children)))
      .join("");

  return parseMarkdown(source, rich)
    .map((block) => {
      switch (block.type) {
        case "image":
          return block.alt;
        case "list":
          return block.items.map(strip).join(" ");
        case "table":
          return [block.header, ...block.rows]
            .map((row) => row.map(strip).filter(Boolean).join(" "))
            .filter(Boolean)
            .join("\n");
        default:
          return strip(block.children);
      }
    })
    .filter((text) => text.length > 0)
    .join("\n\n");
}
