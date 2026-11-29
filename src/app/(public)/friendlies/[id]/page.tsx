import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Goal } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { Surface } from "@/components/ui/surface";
import { FriendlyBadge } from "@/components/public/friendly-card";
import { ClubBadge } from "@/components/public/team-crest";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { ScopedHeadToHead } from "@/components/public/head-to-head";
import { getFriendlyData } from "@/server/public/friendlies";
import { getMeetings } from "@/server/public/matches";
import { formatLeague } from "@/lib/league-time";
import { between, friendlyScorers, isPlayed, type Friendly, type FriendlyStatRow } from "@/lib/friendlies";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const f = (await getFriendlyData()).friendlies.find((x) => x.id === id);
  if (!f) return { title: "Friendly" };
  const score = isPlayed(f) ? ` ${f.homeScore}–${f.awayScore} ` : " vs ";
  return { title: `${f.home.name}${score}${f.away.name} · Friendly`, description: `A friendly between ${f.home.name} and ${f.away.name}, ${f.seasonName}.` };
}

function ClubSide({ club }: { club: Friendly["home"] }) {
  const inner = (
    <>
      <ClubBadge name={club.name} logoUrl={club.logoUrl} size={64} />
      <span className="line-clamp-2 text-center font-display text-subtitle text-fg">{club.name}</span>
    </>
  );
  const cls = "flex min-w-0 flex-1 flex-col items-center gap-2";
  return club.slug ? <Link href={`/teams/${club.slug}`} className={`${cls} hover:underline`}>{inner}</Link> : <span className={cls}>{inner}</span>;
}

function Scorers({ rows, align }: { rows: FriendlyStatRow[]; align: "left" | "right" }) {
  if (!rows.length) return <p className={`text-small text-fg-subtle ${align === "right" ? "text-right" : ""}`}>—</p>;
  return (
    <ul className={`flex flex-col gap-1.5 ${align === "right" ? "items-end" : ""}`}>
      {rows.map((r) => (
        <li key={r.playerId} className="text-body text-fg-body">
          <Link href={`/players/${r.playerId}`} className="hover:underline">{r.playerName}</Link>
          {r.goals > 0 ? <span className="ml-1.5 font-medium text-fg tabular-nums">{r.goals} goal{r.goals > 1 ? "s" : ""}</span> : null}
          {r.assists > 0 ? <span className="ml-1.5 text-small text-fg-subtle">{r.assists} assist{r.assists > 1 ? "s" : ""}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** One friendly: the score, who scored, the player of the match, and the head to head. */
export default async function FriendlyPage({ params }: { params: Params }) {
  const { id } = await params;
  const data = await getFriendlyData();
  const f = data.friendlies.find((x) => x.id === id);
  if (!f) notFound();
  const played = isPlayed(f);
  const scorers = friendlyScorers(data.stats, f);
  const official = await getMeetings(f.home.teamId, f.away.teamId);

  return (
    <PageContainer kind="reading" className="flex flex-col gap-6 py-6 sm:py-8">
      <Link href="/friendlies" className="text-small text-fg-subtle transition-colors hover:text-fg">← Friendlies</Link>

      <Surface pad="lg" className="flex flex-col items-center gap-5">
        <div className="flex flex-wrap items-center justify-center gap-2 text-small text-fg-subtle">
          <FriendlyBadge />
          <span>{f.kickoffAt ? formatLeague(f.kickoffAt, "datetime") : "Date to be set"}</span>
          <span aria-hidden="true">·</span>
          <span>{f.seasonName}</span>
        </div>
        <div className="flex w-full items-center gap-3 sm:gap-6">
          <ClubSide club={f.home} />
          <div className="flex shrink-0 flex-col items-center gap-1">
            {played ? (
              <span className="font-display text-[2.5rem] leading-none text-fg tabular-nums">
                {f.homeScore}<span className="px-2 text-fg-subtle">–</span>{f.awayScore}
              </span>
            ) : (
              <span className="font-display text-title text-fg-subtle">vs</span>
            )}
            <span className="text-small text-fg-subtle">{played ? "Full time" : f.status === "postponed" ? "Postponed" : "Scheduled"}</span>
          </div>
          <ClubSide club={f.away} />
        </div>
        {played ? (
          <div className="grid w-full grid-cols-2 gap-4 border-t border-border pt-4">
            <Scorers rows={scorers.home} align="left" />
            <Scorers rows={scorers.away} align="right" />
          </div>
        ) : null}
        {f.note ? <p className="text-center text-body text-fg-muted">{f.note}</p> : null}
      </Surface>

      {played && f.motm ? (
        <Surface className="flex items-center gap-3">
          <PlayerAvatar name={f.motm.name} photoUrl={f.motm.photoUrl} size={48} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="inline-flex items-center gap-1.5 text-small text-fg-subtle"><Award className="size-4 text-gold" aria-hidden="true" /> Player of the match</span>
            <Link href={`/players/${f.motm.id}`} className="truncate font-medium text-fg hover:underline">{f.motm.name}</Link>
          </span>
        </Surface>
      ) : null}

      <p className="flex items-start gap-2 text-small text-fg-subtle">
        <Goal className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        A friendly counts in each club&rsquo;s, player&rsquo;s and manager&rsquo;s record, and never in a table or a competition&rsquo;s leaderboard.
      </p>

      <ScopedHeadToHead
        home={{ teamId: f.home.teamId, name: f.home.name, slug: f.home.slug, logo: f.home.logoUrl }}
        away={{ teamId: f.away.teamId, name: f.away.name, slug: f.away.slug, logo: f.away.logoUrl }}
        official={official}
        friendlies={between(data.friendlies, f.home.teamId, f.away.teamId)}
        exclude={f.id}
      />
    </PageContainer>
  );
}
