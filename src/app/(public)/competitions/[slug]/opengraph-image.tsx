import { ImageResponse } from "next/og";
import { getCurrentSeason } from "@/server/public/seasons";
import { getCompetition } from "@/server/public/competitions";
import { FORMAT_LABEL } from "@/lib/competitions";
import { OG_ACCENT, OG_COLOUR, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { Frame, vfaCrest } from "@/lib/og-frame";

/*
  Built with the page's params, so the share card is a file the CDN serves
  rather than an image drawn on every request (docs/18, "CPU first"). Others
  are drawn on demand.
*/
export { generateStaticParams } from "./page";

export const alt = "A VFA competition";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

/**
 * The share card for a competition in the live season.
 *
 * The competition's own colour carries it — the same four accents the site
 * uses everywhere else, so a Champions League link is purple in a Discord feed
 * before anyone reads the words.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [season, crest] = await Promise.all([getCurrentSeason(), vfaCrest()]);
  const competition = season ? await getCompetition(season.id, slug) : null;

  if (!competition) {
    return new ImageResponse(
      <Frame accent={OG_COLOUR.gold} crestSrc={crest} eyebrow="Competition">
        <span style={{ fontSize: 56, fontWeight: 700 }}>Competition not found</span>
      </Frame>,
      size,
    );
  }

  const accent = OG_ACCENT[competition.code];
  const format = FORMAT_LABEL[competition.format] ?? null;

  return new ImageResponse(
    <Frame
      accent={accent}
      crestSrc={crest}
      eyebrow={competition.code}
      footer={[season?.name, format].filter(Boolean).join("  ·  ")}
    >
      <span style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.1, color: accent }}>
        {competition.name}
      </span>
      <span style={{ fontSize: 30, marginTop: 20, color: OG_COLOUR.body }}>
        Fixtures, results and standings
      </span>
    </Frame>,
    size,
  );
}
