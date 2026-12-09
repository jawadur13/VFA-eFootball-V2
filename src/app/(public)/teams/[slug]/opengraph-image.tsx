import { ImageResponse } from "next/og";
import { getTeamBySlug, getClubHistory } from "@/server/public/teams";
import { getTeamHonours } from "@/server/public/honours";
import { OG_COLOUR, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { Frame, vfaCrest } from "@/lib/og-frame";

/*
  Built with the page's params, so the share card is a file the CDN serves
  rather than an image drawn on every request (docs/18, "CPU first"). Others
  are drawn on demand.
*/
export { generateStaticParams } from "./page";

export const alt = "A VFA club";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

/** The brand blue: a club belongs to all four competitions, not one of them. */
const ACCENT = "#5aa5ff";

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginRight: 56 }}>
      <span style={{ fontSize: 52, fontWeight: 700, color: OG_COLOUR.fg }}>{value}</span>
      <span style={{ fontSize: 22, color: OG_COLOUR.subtle, letterSpacing: 1 }}>
        {label}
      </span>
    </div>
  );
}

/**
 * The share card for a club: who they are and what they have done.
 *
 * The record is the all-time one, counted across every competition, so the
 * card says the same thing the page it links to says.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const team = await getTeamBySlug(slug);
  const crest = await vfaCrest();

  if (!team) {
    return new ImageResponse(
      <Frame accent={ACCENT} crestSrc={crest} eyebrow="Club">
        <span style={{ fontSize: 56, fontWeight: 700 }}>Club not found</span>
      </Frame>,
      size,
    );
  }

  const [history, honours] = await Promise.all([
    getClubHistory(team.id),
    getTeamHonours(team.id),
  ]);

  const titles = honours.filter((honour) => honour.kind === "champion").length;
  const played = history.allTime.played;

  const footer =
    history.seasons.length > 0
      ? `${history.seasons.length} campaign${history.seasons.length === 1 ? "" : "s"} · all competitions`
      : "No matches on record yet";

  return new ImageResponse(
    <Frame accent={ACCENT} crestSrc={crest} eyebrow="Club" footer={footer}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 150,
            height: 150,
            borderRadius: 75,
            backgroundColor: OG_COLOUR.raised,
            border: `4px solid ${ACCENT}`,
            // Four characters — MTRX, SSFC, SVCF — need the smaller size.
            fontSize: team.short_name.length > 3 ? 44 : 56,
            fontWeight: 700,
            marginRight: 40,
          }}
        >
          {team.short_name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <span style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
            {team.name}
          </span>
          {played > 0 ? (
            <div style={{ display: "flex", marginTop: 28 }}>
              <Figure label="PLAYED" value={String(played)} />
              <Figure label="WON" value={String(history.allTime.won)} />
              <Figure label="WIN RATE" value={`${history.allTime.winRate.toFixed(0)}%`} />
              {titles > 0 ? <Figure label="TITLES" value={String(titles)} /> : null}
            </div>
          ) : null}
        </div>
      </div>
    </Frame>,
    size,
  );
}
