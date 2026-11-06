import { describe, expect, it } from "vitest";
import {
  breadcrumbs,
  newsArticle,
  organization,
  person,
  serializeJsonLd,
  sportsEvent,
  sportsTeam,
  website,
} from "./structured-data";

const SITE = "http://localhost:3000";

describe("structured data builders", () => {
  it("describes the league as an organization", () => {
    const o = organization();
    expect(o["@context"]).toBe("https://schema.org");
    expect(o["@type"]).toBe("SportsOrganization");
    expect(o.name).toBe("Virtual Football Alliance");
    expect(o.url).toBe(SITE);
    expect(o.logo).toMatch(/^http/);
  });

  it("describes the site with a search action", () => {
    const w = website();
    expect(w["@type"]).toBe("WebSite");
    expect(w.potentialAction["@type"]).toBe("SearchAction");
    expect(w.potentialAction.target.urlTemplate).toBe(
      `${SITE}/search?q={search_term_string}`,
    );
    expect(w.potentialAction["query-input"]).toBe("required name=search_term_string");
  });

  it("describes a played match with its teams and score", () => {
    const e = sportsEvent({
      id: "m1",
      homeName: "Apex Aces",
      awayName: "Astral Warriors",
      homeSlug: "apex-aces",
      awaySlug: "astral-warriors",
      competitionName: "Premier League",
      status: "played",
      homeScore: 2,
      awayScore: 1,
    });
    expect(e["@type"]).toBe("SportsEvent");
    expect(e.name).toBe("Apex Aces v Astral Warriors");
    expect(e.url).toBe(`${SITE}/matches/m1`);
    expect(e.homeTeam.name).toBe("Apex Aces");
    expect(e.awayTeam.name).toBe("Astral Warriors");
    expect(e.eventStatus).toBeUndefined();
    expect(e.description).toContain("2-1");
    expect(e.startDate).toBeUndefined();
  });

  it("calls an upcoming match scheduled", () => {
    const e = sportsEvent({
      id: "m3", homeName: "A", awayName: "B", competitionName: "Cup",
      status: "scheduled", homeScore: null, awayScore: null,
    });
    expect(e.eventStatus).toBe("https://schema.org/EventScheduled");
  });

  it("keeps a stored instant as ISO and marks postponed matches", () => {
    const e = sportsEvent({
      id: "m2",
      homeName: "A",
      awayName: "B",
      competitionName: "Cup",
      status: "postponed",
      homeScore: null,
      awayScore: null,
      startDate: "2026-11-01T14:00:00+06:00",
    });
    expect(e.startDate).toBe("2026-11-01T08:00:00.000Z");
    expect(e.eventStatus).toBe("https://schema.org/EventPostponed");
  });

  it("describes a club", () => {
    const t = sportsTeam({
      name: "Apex Aces",
      slug: "apex-aces",
      logoUrl: "https://x/y.png",
      description: "Bio",
      founded: 2020,
    });
    expect(t["@type"]).toBe("SportsTeam");
    expect(t.url).toBe(`${SITE}/teams/apex-aces`);
    expect(t.logo).toBe("https://x/y.png");
    expect(t.foundingDate).toBe("2020");
    expect(sportsTeam({ name: "N", slug: "n" }).logo).toBeUndefined();
  });

  it("describes a person", () => {
    const p = person({ path: "/players/p1", name: "Ada", photoUrl: null, teamName: "Apex Aces" });
    expect(p["@type"]).toBe("Person");
    expect(p.url).toBe(`${SITE}/players/p1`);
    expect(p.name).toBe("Ada");
    expect(p.memberOf?.name).toBe("Apex Aces");
    expect(p.image).toBeUndefined();
  });

  it("describes a news article", () => {
    const a = newsArticle({
      title: "T",
      slug: "t",
      excerpt: "E",
      coverUrl: "https://x/c.png",
      publishedAt: "2026-11-01T08:00:00Z",
      authorName: "Bo",
    });
    expect(a["@type"]).toBe("NewsArticle");
    expect(a.headline).toBe("T");
    expect(a.datePublished).toBe("2026-11-01T08:00:00.000Z");
    expect(a.author?.name).toBe("Bo");
    expect(a.url).toBe(`${SITE}/news/t`);
  });

  it("builds ordered breadcrumbs", () => {
    const b = breadcrumbs([
      { name: "Home", path: "/" },
      { name: "News", path: "/news" },
    ]);
    expect(b["@type"]).toBe("BreadcrumbList");
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(b.itemListElement[1].item).toBe(`${SITE}/news`);
  });
});

describe("serializeJsonLd", () => {
  it("escapes the line separators that break script parsing", () => {
    const out = serializeJsonLd({ name: "a\u2028b\u2029c" });
    expect(out).not.toMatch(/[\u2028\u2029]/);
    expect(JSON.parse(out).name).toBe("a\u2028b\u2029c");
  });

  it("escapes < so a value cannot close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(out).toContain(String.raw`\u003c/script>`);
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});
