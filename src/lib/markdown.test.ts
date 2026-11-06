import { describe, expect, it } from "vitest";
import {
  parseInline,
  parseMarkdown,
  classifyHref,
  cleanHref,
  collectLinks,
  invalidLinks,
  markdownToText,
  type Inline,
} from "./markdown";

/** Flatten to a compact string so assertions stay readable. */
function show(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
          return node.value;
        case "bold":
          return `B(${show(node.children)})`;
        case "italic":
          return `I(${show(node.children)})`;
        case "link":
          return `L[${node.href}](${show(node.children)})`;
      }
    })
    .join("");
}

describe("classifyHref", () => {
  it("accepts site paths and anchors", () => {
    expect(classifyHref("/teams/aurora")).toBe("internal");
    expect(classifyHref("#3-3-1")).toBe("internal");
  });

  it("accepts http and https", () => {
    expect(classifyHref("https://example.com/x")).toBe("external");
    expect(classifyHref("http://example.com")).toBe("external");
  });

  it("refuses every other scheme without a blocklist", () => {
    expect(classifyHref("javascript:alert(1)")).toBeNull();
    expect(classifyHref("data:text/html,<script>")).toBeNull();
    expect(classifyHref("mailto:someone@example.com")).toBeNull();
    expect(classifyHref("//evil.example.com")).toBeNull();
    expect(classifyHref("   ")).toBeNull();
  });

  it("is not fooled by leading whitespace", () => {
    expect(classifyHref("  javascript:alert(1)")).toBeNull();
  });

  it("refuses a backslash-escaped protocol-relative path", () => {
    expect(classifyHref("/\\evil.com")).toBeNull();
    expect(classifyHref("\\\\evil.com")).toBeNull();
    expect(classifyHref("/\\/evil.com")).toBeNull();
  });

  it("is not fooled by control characters browsers strip", () => {
    expect(classifyHref("/\t/evil.com")).toBeNull();
    expect(classifyHref("/\n/evil.com")).toBeNull();
    expect(classifyHref("\t//evil.com")).toBeNull();
    expect(classifyHref("/\r\\evil.com")).toBeNull();
    expect(classifyHref("java\tscript:alert(1)")).toBe(null);
  });

  it("renders the cleaned href, not the raw one", () => {
    expect(show(parseInline("[x](/te\nams/a)"))).toBe("L[/teams/a](x)");
    expect(cleanHref(" /a\tb ")).toBe("/ab");
  });

  it("internalOnly refuses external links", () => {
    expect(classifyHref("https://example.com", { internalOnly: true })).toBeNull();
    expect(classifyHref("/teams/x", { internalOnly: true })).toBe("internal");
    expect(classifyHref("#top", { internalOnly: true })).toBe("internal");
  });
});

describe("parseInline", () => {
  it("reads plain text", () => {
    expect(show(parseInline("just words"))).toBe("just words");
  });

  it("reads bold and italic", () => {
    expect(show(parseInline("a **bold** b"))).toBe("a B(bold) b");
    expect(show(parseInline("a *it* b"))).toBe("a I(it) b");
    expect(show(parseInline("a _it_ b"))).toBe("a I(it) b");
  });

  it("nests italic inside bold", () => {
    expect(show(parseInline("**bold *and* more**"))).toBe("B(bold I(and) more)");
  });

  it("leaves underscores inside words alone", () => {
    expect(show(parseInline("home_team_id stays"))).toBe("home_team_id stays");
  });

  it("honours a backslash escape", () => {
    expect(show(parseInline("\\*not italic\\*"))).toBe("*not italic*");
  });

  it("leaves an unclosed marker as text", () => {
    expect(show(parseInline("2 * 3 = 6"))).toBe("2 * 3 = 6");
    expect(show(parseInline("**never closed"))).toBe("**never closed");
  });

  it("reads internal and external links", () => {
    expect(show(parseInline("see [the club](/teams/aurora)"))).toBe(
      "see L[/teams/aurora](the club)",
    );
    expect(show(parseInline("[docs](https://example.com)"))).toBe(
      "L[https://example.com](docs)",
    );
  });

  it("marks up link text", () => {
    expect(show(parseInline("[**bold** link](/x)"))).toBe("L[/x](B(bold) link)");
  });

  it("degrades a refused target to its own text", () => {
    expect(show(parseInline("[click](javascript:alert(1))"))).toBe("click)");
  });

  it("never produces markup for angle brackets", () => {
    const nodes = parseInline("<script>alert(1)</script>");
    expect(show(nodes)).toBe("<script>alert(1)</script>");
    expect(nodes.every((n) => n.type === "text")).toBe(true);
  });
});

describe("parseMarkdown", () => {
  it("splits paragraphs on blank lines", () => {
    const blocks = parseMarkdown("one\n\ntwo");
    expect(blocks).toHaveLength(2);
    expect(blocks[0].type).toBe("paragraph");
  });

  it("joins wrapped lines into one paragraph", () => {
    const blocks = parseMarkdown("one\ntwo");
    expect(blocks).toHaveLength(1);
    expect(show((blocks[0] as { children: Inline[] }).children)).toBe("one two");
  });

  it("ignores block syntax when rich is off", () => {
    const blocks = parseMarkdown("## Heading\n\n- item", false);
    expect(blocks.every((b) => b.type === "paragraph")).toBe(true);
    expect(show((blocks[0] as { children: Inline[] }).children)).toBe("## Heading");
  });

  it("reads headings when rich is on", () => {
    const blocks = parseMarkdown("## Two\n\n### Three", true);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "heading"]);
    expect(blocks.map((b) => (b as { level: number }).level)).toEqual([2, 3]);
  });

  it("reads bulleted and numbered lists", () => {
    const bullets = parseMarkdown("- one\n- two", true);
    expect(bullets[0]).toMatchObject({ type: "list", ordered: false });
    expect((bullets[0] as { items: Inline[][] }).items).toHaveLength(2);

    const ordered = parseMarkdown("1. one\n2. two", true);
    expect(ordered[0]).toMatchObject({ type: "list", ordered: true });
  });

  it("reads a multi-line quote as one block", () => {
    const blocks = parseMarkdown("> first\n> second", true);
    expect(blocks).toHaveLength(1);
    expect(show((blocks[0] as { children: Inline[] }).children)).toBe("first second");
  });

  it("reads an image and refuses an unsafe source", () => {
    expect(parseMarkdown("![alt](/covers/x.webp)", true)[0]).toMatchObject({
      type: "image",
      src: "/covers/x.webp",
      alt: "alt",
    });
    expect(parseMarkdown("![alt](javascript:x)", true)[0].type).toBe("paragraph");
  });

  it("returns nothing for empty or whitespace input", () => {
    expect(parseMarkdown("")).toEqual([]);
    expect(parseMarkdown("   \n\n  ")).toEqual([]);
  });
});

describe("link collection", () => {
  it("finds every target, images included", () => {
    expect(collectLinks("[a](/x) and ![b](/y.png) and [c](https://z.test)")).toEqual([
      "/x",
      "/y.png",
      "https://z.test",
    ]);
  });

  it("reports only the targets the renderer would refuse", () => {
    expect(invalidLinks("[ok](/x) [bad](javascript:1) [also-bad](ftp://h/f)")).toEqual([
      "javascript:1",
      "ftp://h/f",
    ]);
  });
});

describe("markdownToText", () => {
  it("strips marks and keeps the words", () => {
    expect(markdownToText("**bold** and [linked](/x)")).toBe("bold and linked");
  });

  it("flattens rich blocks", () => {
    expect(markdownToText("## Title\n\n- one\n- two", true)).toBe("Title\n\none two");
  });
});

describe("markdownToText for spoken answers", () => {
  it("keeps link text, drops URLs, emphasis, and list/heading markers", () => {
    const text = markdownToText(
      "## Title\n\n**Bold** and [Rafid](/players/1) *won*.\n\n- one\n- two",
      true,
    );
    expect(text).toBe("Title\n\nBold and Rafid won.\n\none two");
    expect(text).not.toMatch(/[\[\]()*#]|\/players/);
  });
});

describe("tables (news articles only)", () => {
  const source = [
    "Intro line.",
    "",
    "| | P | Pts | Pos |",
    "|---|---|---|---|",
    "| Premier League | 22 | 16 | **9th** |",
    "| All competitions | 30 | | |",
    "",
    "After.",
  ].join("\n");

  it("parses a header, a separator and body rows into one table block", () => {
    const blocks = parseMarkdown(source, true);
    expect(blocks.map((b) => b.type)).toEqual(["paragraph", "table", "paragraph"]);
    const table = blocks[1];
    if (table.type !== "table") throw new Error("not a table");
    expect(table.header.map((cell) => cell.map((n) => (n.type === "text" ? n.value : "")).join(""))).toEqual(["", "P", "Pts", "Pos"]);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0][3]).toEqual([{ type: "bold", children: [{ type: "text", value: "9th" }] }]);
    expect(table.rows[1]).toHaveLength(4);
    expect(table.rows[1][2]).toEqual([]);
  });

  it("pads short rows and trims long ones to the header's width", () => {
    const blocks = parseMarkdown("| a | b |\n|---|---|\n| 1 |\n| 1 | 2 | 3 |", true);
    const table = blocks[0];
    if (table.type !== "table") throw new Error("not a table");
    expect(table.rows.map((r) => r.length)).toEqual([2, 2]);
  });

  it("is not a table without the separator line", () => {
    const blocks = parseMarkdown("| a | b |\n| 1 | 2 |", true);
    expect(blocks.map((b) => b.type)).toEqual(["paragraph"]);
  });

  it("stays plain text in the rulebook (non-rich) grammar", () => {
    expect(parseMarkdown(source, false).every((b) => b.type === "paragraph")).toBe(true);
  });

  it("reads as plain text with the cells separated", () => {
    expect(markdownToText("| a | b |\n|---|---|\n| **1** | 2 |", true)).toBe("a b\n1 2");
  });
});
