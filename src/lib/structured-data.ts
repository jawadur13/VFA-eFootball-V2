import { SITE_URL } from "@/lib/site-url";

/**
 * Pure builders for schema.org JSON-LD. Pages pass plain fields in; nothing
 * here reads the database, so each builder is testable on its own.
 */

const CONTEXT = "https://schema.org" as const;
const SITE_NAME = "Virtual Football Alliance";

const abs = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;
const iso = (value: string) => new Date(value).toISOString();

/**
 * JSON for a `<script type="application/ld+json">`. `JSON.stringify` does not
 * escape `<`, so a title containing `</script>` would end the tag and let the
 * rest run as markup. `<` is the same string to a JSON parser.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, String.raw`\u003c`)
    // Legal in JSON, but line terminators in older JavaScript parsers.
    .replace(/\u2028/g, String.raw`\u2028`)
    .replace(/\u2029/g, String.raw`\u2029`);
}

export function organization() {
  return {
    "@context": CONTEXT,
    "@type": "SportsOrganization" as const,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logos/VFA_logo.webp`,
    sport: "Soccer",
  };
}

export function website() {
  return {
    "@context": CONTEXT,
    "@type": "WebSite" as const,
    name: SITE_NAME,
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction" as const,
      target: { "@type": "EntryPoint" as const, urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** schema.org has no "finished" status, so a played match carries none. */
function eventStatus(status: string): string | undefined {
  if (status === "postponed") return "https://schema.org/EventPostponed";
  if (status === "played") return undefined;
  return "https://schema.org/EventScheduled";
}

export function sportsEvent(match: {
  id: string;
  homeName: string | null;
  awayName: string | null;
  homeSlug?: string | null;
  awaySlug?: string | null;
  competitionName: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  /** A stored instant, when the match has one. The schedule only has a Gameweek, so it is usually absent. */
  startDate?: string | null;
}) {
  const home = match.homeName ?? "TBC";
  const away = match.awayName ?? "TBC";
  const played = match.status === "played" && match.homeScore != null && match.awayScore != null;
  const team = (name: string, slug?: string | null) => ({
    "@type": "SportsTeam" as const,
    name,
    ...(slug ? { url: abs(`/teams/${slug}`) } : {}),
  });
  return {
    "@context": CONTEXT,
    "@type": "SportsEvent" as const,
    name: `${home} v ${away}`,
    url: abs(`/matches/${match.id}`),
    sport: "Soccer",
    ...(match.startDate ? { startDate: iso(match.startDate) } : {}),
    ...(eventStatus(match.status) ? { eventStatus: eventStatus(match.status) } : {}),
    description: played
      ? `${match.competitionName}: ${home} ${match.homeScore}-${match.awayScore} ${away}`
      : `${match.competitionName}: ${home} v ${away}`,
    homeTeam: team(home, match.homeSlug),
    awayTeam: team(away, match.awaySlug),
    superEvent: { "@type": "SportsEvent" as const, name: match.competitionName },
  };
}

export function sportsTeam(team: {
  name: string;
  slug: string;
  logoUrl?: string | null;
  description?: string | null;
  founded?: number | string | null;
}) {
  return {
    "@context": CONTEXT,
    "@type": "SportsTeam" as const,
    name: team.name,
    url: abs(`/teams/${team.slug}`),
    sport: "Soccer",
    ...(team.logoUrl ? { logo: team.logoUrl } : {}),
    ...(team.description ? { description: team.description } : {}),
    ...(team.founded ? { foundingDate: String(team.founded) } : {}),
  };
}

export function person(p: {
  /** Site path of the profile, e.g. `/players/<id>`. */
  path: string;
  name: string;
  photoUrl?: string | null;
  description?: string | null;
  teamName?: string | null;
}) {
  return {
    "@context": CONTEXT,
    "@type": "Person" as const,
    name: p.name,
    url: abs(p.path),
    ...(p.photoUrl ? { image: p.photoUrl } : {}),
    ...(p.description ? { description: p.description } : {}),
    ...(p.teamName ? { memberOf: { "@type": "SportsTeam" as const, name: p.teamName } } : {}),
  };
}

export function newsArticle(a: {
  title: string;
  slug: string;
  excerpt?: string | null;
  coverUrl?: string | null;
  publishedAt?: string | null;
  authorName?: string | null;
}) {
  return {
    "@context": CONTEXT,
    "@type": "NewsArticle" as const,
    headline: a.title,
    url: abs(`/news/${a.slug}`),
    ...(a.excerpt ? { description: a.excerpt } : {}),
    ...(a.coverUrl ? { image: [a.coverUrl] } : {}),
    ...(a.publishedAt ? { datePublished: iso(a.publishedAt) } : {}),
    ...(a.authorName ? { author: { "@type": "Person" as const, name: a.authorName } } : {}),
    publisher: { "@type": "Organization" as const, name: SITE_NAME },
  };
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList" as const,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: item.name,
      item: abs(item.path),
    })),
  };
}
