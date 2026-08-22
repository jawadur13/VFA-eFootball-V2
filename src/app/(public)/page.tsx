import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import {
  getUpcomingMatches,
  getRecentResults,
  getStandings,
} from "@/lib/public-queries";
import { MatchCard } from "@/components/public/match-card";
import { StandingsTable } from "@/components/public/standings-table";
import { COMPETITION_META } from "@/lib/competitions";
import { Button } from "@/components/ui/button";

export default async function Home() {
  const supabase = await createClient();

  const [{ data: competitions }, upcoming, recent, { data: news }] =
    await Promise.all([
      supabase.from("competitions").select("id, code, name, slug, status"),
      getUpcomingMatches(4),
      getRecentResults(4),
      supabase
        .from("news")
        .select("id, title, slug, excerpt, cover_url, published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(3),
    ]);

  // VPL standings snapshot (top 5) — first league stage of the Premier League.
  const vpl = (competitions ?? []).find((c) => c.code === "VPL");
  let vplTop: Awaited<ReturnType<typeof getStandings>> = [];
  if (vpl) {
    const { data: stage } = await supabase
      .from("stages")
      .select("id")
      .eq("competition_id", vpl.id)
      .neq("type", "knockout")
      .order("order")
      .limit(1)
      .maybeSingle();
    if (stage) {
      vplTop = (await getStandings(stage.id, vpl.id)).slice(0, 5);
    }
  }

  return (
    <div className="flex flex-col gap-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-2)] px-6 py-14 text-center">
        <div className="flex flex-col items-center gap-5">
          <Image
            src="/logos/VFA_logo.webp"
            alt="VFA"
            width={96}
            height={96}
            priority
          />
          <h1 className="font-display text-4xl font-bold text-fg sm:text-5xl">
            Virtual Football Association
          </h1>
          <p className="max-w-xl text-lg text-fg-body">
            The official home of VFA eFootball — tournaments, leagues, fixtures,
            standings, and player stats.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/competitions">Explore competitions</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/standings">View standings</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Competition tiles */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {(competitions ?? [])
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((c) => {
            const meta = COMPETITION_META[c.code];
            return (
              <Link
                key={c.id}
                href={`/competitions/${c.slug}`}
                className="flex flex-col items-center gap-3 rounded-xl border border-border bg-bg-elev p-5 text-center transition-colors hover:bg-bg-hover"
              >
                <Image src={meta.logo} alt={c.name} width={56} height={56} />
                <span
                  style={{ color: meta.accentVar }}
                  className="font-display text-xl font-bold"
                >
                  {c.code}
                </span>
                <span className="text-xs text-fg-muted">{meta.short}</span>
              </Link>
            );
          })}
      </section>

      {/* Latest news */}
      {news && news.length > 0 ? (
        <section className="flex flex-col gap-4">
          <SectionHeader title="Latest news" href="/news" />
          <div className="grid gap-4 sm:grid-cols-3">
            {news.map((n) => (
              <Link
                key={n.id}
                href={`/news/${n.slug}`}
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-bg-elev transition-colors hover:bg-bg-hover"
              >
                {n.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={n.cover_url}
                    alt=""
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <div className="aspect-video w-full bg-gradient-to-br from-[var(--brand-primary-2)] to-[var(--bg-elev)]" />
                )}
                <div className="flex flex-col gap-1 p-4">
                  <h3 className="font-medium text-fg">{n.title}</h3>
                  {n.excerpt ? (
                    <p className="line-clamp-2 text-sm text-fg-muted">
                      {n.excerpt}
                    </p>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Fixtures + results */}
      <section className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <SectionHeader title="Upcoming fixtures" href="/fixtures" />
          {upcoming.length > 0 ? (
            <div className="flex flex-col gap-3">
              {upcoming.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <EmptyState text="No upcoming fixtures scheduled." />
          )}
        </div>
        <div className="flex flex-col gap-4">
          <SectionHeader title="Recent results" href="/results" />
          {recent.length > 0 ? (
            <div className="flex flex-col gap-3">
              {recent.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <EmptyState text="No results yet." />
          )}
        </div>
      </section>

      {/* VPL standings snapshot */}
      {vplTop.length > 0 && vpl ? (
        <section className="flex flex-col gap-4">
          <SectionHeader
            title="Premier League — top of the table"
            href={`/competitions/${vpl.slug}`}
          />
          <StandingsTable rows={vplTop} showForm={false} />
        </section>
      ) : null}
    </div>
  );
}

function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-display text-xl font-bold text-fg">{title}</h2>
      <Link href={href} className="text-sm text-accent-blue hover:underline">
        View all →
      </Link>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-border bg-bg-elev p-6 text-center text-sm text-fg-muted">
      {text}
    </p>
  );
}
