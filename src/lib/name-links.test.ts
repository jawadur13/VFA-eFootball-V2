import { describe, it, expect } from "vitest";
import { linkNames, pickArticleClub, scanNames, type NameEntry } from "@/lib/name-links";
import type { Block, Inline } from "@/lib/markdown";

const player = (name: string, id = name.toLowerCase().replace(/\s+/g, "-")): NameEntry => ({
  name,
  href: `/players/${id}`,
  kind: "player",
});
const club = (name: string, slug = name.toLowerCase().replace(/\s+/g, "-")): NameEntry => ({
  name,
  href: `/teams/${slug}`,
  kind: "club",
});

const para = (...children: Inline[]): Block => ({ type: "paragraph", children });
const text = (value: string): Inline => ({ type: "text", value });

/** Flatten inlines to a readable string: links as [text](href). */
function show(nodes: Inline[]): string {
  return nodes
    .map((n) => {
      if (n.type === "text") return n.value;
      if (n.type === "link") return `[${show(n.children)}](${n.href})`;
      if (n.type === "bold") return `**${show(n.children)}**`;
      return `*${show(n.children)}*`;
    })
    .join("");
}
const firstPara = (blocks: Block[]) => {
  const b = blocks[0];
  if (b.type !== "paragraph") throw new Error("not a paragraph");
  return show(b.children);
};

describe("scanNames", () => {
  it("matches whole words only", () => {
    const hits = scanNames("Messiah and Messi", [player("Messi")]);
    expect(hits.map((h) => h.start)).toEqual([12]);
  });

  it("prefers the longest name at the same position", () => {
    const hits = scanNames("Real Madrid won", [club("Real"), club("Real Madrid")]);
    expect(hits).toHaveLength(1);
    expect(hits[0].entry.name).toBe("Real Madrid");
  });

  it("does not overlap: a longer name consumes the shorter one inside it", () => {
    const hits = scanNames("Madrid Real Madrid", [club("Madrid"), club("Real Madrid")]);
    expect(hits.map((h) => h.entry.name)).toEqual(["Madrid", "Real Madrid"]);
  });

  it("treats punctuation as a boundary", () => {
    const hits = scanNames("(Messi), Messi's goal. Messi!", [player("Messi")]);
    expect(hits).toHaveLength(3);
  });

  it("is case sensitive", () => {
    expect(scanNames("messi MESSI Messi", [player("Messi")])).toHaveLength(1);
  });

  it("leaves Bangla text untouched and does not match inside a Bangla word", () => {
    const entries = [player("Messi"), player("রাফি")];
    expect(scanNames("আজকের ম্যাচে দারুণ খেলা", entries)).toEqual([]);
    // a Bangla name glued to more Bangla letters is not a whole word
    expect(scanNames("রাফিক", entries)).toEqual([]);
    expect(scanNames("আজ রাফি গোল করেছে", entries)).toHaveLength(1);
  });

  it("drops ambiguous names (same text, different targets) and tiny names", () => {
    const entries = [player("Sam", "1"), player("Sam", "2"), player("Al"), player("Joe Bloggs")];
    expect(scanNames("Sam, Al and Joe Bloggs", entries).map((h) => h.entry.name)).toEqual([
      "Joe Bloggs",
    ]);
  });

  it("does not drop an entry listed twice with the same target", () => {
    const entries = [club("Delta FC", "delta"), club("Delta FC", "delta")];
    expect(scanNames("Delta FC", entries)).toHaveLength(1);
  });

  it('links "Ali" inside "Ali-Khan" (documented: a hyphen is a word boundary)', () => {
    const hits = scanNames("Ali-Khan scored", [player("Ali")]);
    expect(hits.map((h) => [h.start, h.end])).toEqual([[0, 3]]);
  });

  it("matches across runs of whitespace and newlines, reporting original offsets", () => {
    const text = "Real  Madrid and Real\nMadrid";
    const hits = scanNames(text, [club("Real Madrid")]);
    expect(hits.map((h) => text.slice(h.start, h.end))).toEqual(["Real  Madrid", "Real\nMadrid"]);
  });

  it("keeps the rendered text when linking across whitespace", () => {
    const { blocks } = linkNames([para(text("See Real  Madrid now"))], [club("Real Madrid")]);
    expect(firstPara(blocks)).toBe("See [Real  Madrid](/teams/real-madrid) now");
  });

  it("copes with regex characters in a name", () => {
    expect(scanNames("St. John (B) wins", [player("St. John (B)")])).toHaveLength(1);
  });
});

describe("linkNames", () => {
  const entries = [player("Messi"), player("Karim Benzema"), club("Real Madrid"), club("Barca")];

  it("links only the first occurrence of each name", () => {
    const { blocks } = linkNames([para(text("Messi scored. Later Messi scored again."))], entries);
    expect(firstPara(blocks)).toBe("[Messi](/players/messi) scored. Later Messi scored again.");
  });

  it("links the first occurrence across blocks, not per block", () => {
    const { blocks } = linkNames(
      [para(text("Messi starts.")), para(text("Messi finishes."))],
      entries,
    );
    expect(firstPara([blocks[0]])).toBe("[Messi](/players/messi) starts.");
    expect(firstPara([blocks[1]])).toBe("Messi finishes.");
  });

  it("links several different names in one text node", () => {
    const { blocks } = linkNames([para(text("Karim Benzema joins Real Madrid."))], entries);
    expect(firstPara(blocks)).toBe(
      "[Karim Benzema](/players/karim-benzema) joins [Real Madrid](/teams/real-madrid).",
    );
  });

  it("never links inside an existing link, and does not spend the first occurrence there", () => {
    const { blocks } = linkNames(
      [para({ type: "link", href: "/x", children: [text("Messi")] }, text(" and Messi"))],
      entries,
    );
    expect(firstPara(blocks)).toBe("[Messi](/x) and [Messi](/players/messi)");
  });

  it("never links inside headings", () => {
    const heading: Block = { type: "heading", level: 2, children: [text("Messi returns")] };
    const { blocks } = linkNames([heading, para(text("Messi is back."))], entries);
    expect(blocks[0]).toEqual(heading);
    expect(firstPara([blocks[1]])).toBe("[Messi](/players/messi) is back.");
  });

  it("links inside bold, list items, quotes and table cells", () => {
    const blocks: Block[] = [
      para({ type: "bold", children: [text("Messi")] }),
      { type: "list", ordered: false, items: [[text("Barca win")]] },
      { type: "quote", children: [text("Real Madrid lose")] },
      { type: "table", header: [[text("Club")]], rows: [[[text("Karim Benzema")]]] },
    ];
    const out = linkNames(blocks, entries).blocks;
    expect(show((out[0] as Extract<Block, { type: "paragraph" }>).children)).toBe(
      "**[Messi](/players/messi)**",
    );
    expect(JSON.stringify(out[1])).toContain("/teams/barca");
    expect(JSON.stringify(out[2])).toContain("/teams/real-madrid");
    expect(JSON.stringify(out[3])).toContain("/players/karim-benzema");
  });

  it("leaves text with no names exactly as it was (same object)", () => {
    const input = [para(text("Nothing to see here."))];
    const { blocks } = linkNames(input, entries);
    expect(blocks[0]).toBe(input[0]);
  });

  it("leaves Bangla paragraphs untouched", () => {
    const input = [para(text("আজকের ম্যাচে দারুণ খেলা হয়েছে।"))];
    expect(linkNames(input, entries).blocks[0]).toBe(input[0]);
  });

  it("reports every distinct club mentioned, including in headings and links", () => {
    const { clubs } = linkNames(
      [
        { type: "heading", level: 2, children: [text("Barca on top")] },
        para({ type: "link", href: "/x", children: [text("Real Madrid")] }, text(", Barca")),
      ],
      entries,
    );
    expect(clubs.map((c) => c.name).sort()).toEqual(["Barca", "Real Madrid"]);
  });

  it("does not report players as clubs", () => {
    expect(linkNames([para(text("Messi"))], entries).clubs).toEqual([]);
  });

  it("is a no-op with an empty index", () => {
    const input = [para(text("Messi"))];
    expect(linkNames(input, []).blocks).toEqual(input);
  });
});

describe("pickArticleClub", () => {
  const names = [club("Real Madrid"), club("Barca"), player("Messi")];
  const body = (...c: NameEntry[]) => c;

  it("uses the one club named in the title, even if the body names others", () => {
    expect(pickArticleClub("Real Madrid win again", body(club("Barca"), club("Real Madrid")), names)?.name).toBe(
      "Real Madrid",
    );
  });
  it("shows no card when the title names two clubs", () => {
    expect(pickArticleClub("Real Madrid beat Barca", body(club("Barca")), names)).toBeNull();
  });
  it("falls back to the body when the title names none and the body names one", () => {
    expect(pickArticleClub("A big night", body(club("Barca")), names)?.name).toBe("Barca");
  });
  it("shows no card when the title names none and the body names several", () => {
    expect(pickArticleClub("A big night", body(club("Barca"), club("Real Madrid")), names)).toBeNull();
  });
  it("shows no card when nobody is named, and ignores players", () => {
    expect(pickArticleClub("Messi returns", [], names)).toBeNull();
  });
});
