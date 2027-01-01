import { isNoParam } from "@/lib/static-params";
import { ImageResponse } from "next/og";
import { getMatch } from "@/server/public/matches";
import { COMPETITION_META } from "@/lib/competitions";
import { sideLabel } from "@/lib/slot-source";
import { OG_ACCENT, OG_COLOUR, OG_CONTENT_TYPE, OG_SIZE, ogInitials } from "@/lib/og";
import { Frame, OgClub, vfaCrest } from "@/lib/og-frame";

/*
  Built with the page's params, so the share card is a file the CDN serves
  rather than an image drawn on every request (docs/18, "CPU first"). Others
  are drawn on demand.
*/
export { generateStaticParams } from "./page";

export const alt = "A VFA match";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

/**
 * The share card for one match.
 *
 * The score is on it once the match has been played and not before — a
 * scheduled fixture shows "v", so posting the link to a Gameweek does not
 * spoil the result for anyone who has not watched it yet.
 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = isNoParam(id) ? null : await getMatch(id);
  const crest = await vfaCrest();

  if (!match) {
    return new ImageResponse(
      <Frame accent={OG_COLOUR.gold} crestSrc={crest} eyebrow="Match">
        <span style={{ fontSize: 56, fontWeight: 700 }}>Match not found</span>
      </Frame>,
      size,
    );
  }

  const accent = OG_ACCENT[match.competitionCode];
  const meta = COMPETITION_META[match.competitionCode];
  const played = match.status === "played" && match.homeScore !== null;

  const home = sideLabel(match.homeName, match.homeFrom);
  const away = sideLabel(match.awayName, match.awayFrom);

  /*
    The competition is already named top right, so the stage is only worth the
    room when it says something else. A league's stage is usually named after
    the competition it is in — "Champions League" inside "VFA Champions
    League" — so the test is containment, not equality.
  */
  const stage =
    match.stageName && !match.competitionName.includes(match.stageName)
      ? match.stageName
      : null;

  const detail = [
    match.seasonName,
    match.gameweekLabel ?? match.roundLabel ?? stage,
    played ? "Full time" : "Scheduled",
  ]
    .filter(Boolean)
    .join("  ·  ");

  return new ImageResponse(
    <Frame accent={accent} crestSrc={crest} eyebrow={meta.short} footer={detail}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <OgClub
          name={home}
          initials={match.homeShort ?? (match.homeName ? ogInitials(home) : "?")}
          accent={accent}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            style={{
              fontSize: played ? 96 : 64,
              fontWeight: 700,
              color: OG_COLOUR.fg,
            }}
          >
            {played ? `${match.homeScore} – ${match.awayScore}` : "v"}
          </span>
          {played && match.penalties && match.homePens !== null ? (
            <span style={{ fontSize: 24, color: OG_COLOUR.muted, marginTop: 6 }}>
              {`${match.homePens}–${match.awayPens} on penalties`}
            </span>
          ) : null}
        </div>

        <OgClub
          name={away}
          initials={match.awayShort ?? (match.awayName ? ogInitials(away) : "?")}
          accent={accent}
          align="right"
        />
      </div>
    </Frame>,
    size,
  );
}
