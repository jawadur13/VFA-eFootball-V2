import { ImageResponse } from "next/og";
import { getSeasonBySlug } from "@/server/public/seasons";
import { listSeasonHonours } from "@/server/public/honours";
import { getRecords } from "@/server/public/records";
import { OG_ACCENT, OG_COLOUR, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { Frame, vfaCrest } from "@/lib/og-frame";

/*
  Built with the page's params, so the share card is a file the CDN serves
  rather than an image drawn on every request (docs/18, "CPU first"). Others
  are drawn on demand.
*/
export { generateStaticParams } from "./layout";

export const alt = "A VFA season";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

/** Gold, because a closed season is read for who won it. */
const ACCENT = OG_COLOUR.gold;

/**
 * The share card for an archived season: what was played, and who won.
 *
 * A season with no surviving results says so rather than showing a zero —
 * Season 02 has champions on the board and nothing else, and a card claiming
 * "0 matches" would read as a broken page instead of a lost one.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [season, crest] = await Promise.all([getSeasonBySlug(slug), vfaCrest()]);

  if (!season) {
    return new ImageResponse(
      <Frame accent={ACCENT} crestSrc={crest} eyebrow="Season">
        <span style={{ fontSize: 56, fontWeight: 700 }}>Season not found</span>
      </Frame>,
      size,
    );
  }

  const [records, honours] = await Promise.all([getRecords(), listSeasonHonours()]);

  const played = records.seasons.find((row) => row.slug === season.slug);
  const champions = (
    honours.find((row) => row.seasonSlug === season.slug)?.competitions ?? []
  )
    .filter((competition) => competition.champion)
    .slice(0, 4);

  return new ImageResponse(
    <Frame
      accent={ACCENT}
      crestSrc={crest}
      eyebrow="Season"
      footer={
        played
          ? `${played.matches} matches · ${played.goals} goals · ${played.goalsPerMatch.toFixed(2)} a match`
          : "Results not on record"
      }
    >
      <span style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.1 }}>
        {season.name}
      </span>

      {champions.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 28 }}>
          <span style={{ fontSize: 22, letterSpacing: 2, color: OG_COLOUR.subtle }}>
            CHAMPIONS
          </span>
          {champions.map((competition) => (
            <div
              key={competition.competitionId ?? competition.competitionName}
              style={{ display: "flex", alignItems: "center", marginTop: 12 }}
            >
              <span
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  width: 78,
                  color: competition.competitionCode
                    ? OG_ACCENT[competition.competitionCode]
                    : OG_COLOUR.muted,
                }}
              >
                {competition.competitionCode ?? "—"}
              </span>
              <span style={{ fontSize: 34, color: OG_COLOUR.fg }}>
                {competition.champion?.subjectName ?? ""}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </Frame>,
    size,
  );
}
