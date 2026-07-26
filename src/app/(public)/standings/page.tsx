import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { getStandings } from "@/lib/public-queries";
import { StandingsTable } from "@/components/public/standings-table";
import { CompetitionBadge } from "@/components/public/competition-badge";
import type { Database } from "@/lib/database.types";

export const metadata = { title: "Standings — VFA" };

type Code = Database["public"]["Enums"]["competition_code"];

export default async function StandingsPage() {
  const supabase = await createClient();
  const { data: competitions } = await supabase
    .from("competitions")
    .select("id, code, name, slug, format")
    .neq("format", "knockout")
    .order("code");

  const blocks: {
    code: Code;
    name: string;
    slug: string;
    tables: { label: string; rows: Awaited<ReturnType<typeof getStandings>> }[];
  }[] = [];

  for (const c of competitions ?? []) {
    const { data: stages } = await supabase
      .from("stages")
      .select("id, name, type, order, groups(id, name, order)")
      .eq("competition_id", c.id)
      .neq("type", "knockout")
      .order("order");

    const tables: {
      label: string;
      rows: Awaited<ReturnType<typeof getStandings>>;
    }[] = [];
    for (const stage of stages ?? []) {
      const groups = (stage.groups ?? []).sort((a, b) => a.order - b.order);
      if (groups.length > 0) {
        for (const g of groups) {
          tables.push({
            label: `${stage.name} — ${g.name}`,
            rows: await getStandings(stage.id, c.id, g.id),
          });
        }
      } else {
        tables.push({
          label: stage.name,
          rows: await getStandings(stage.id, c.id),
        });
      }
    }
    if (tables.some((t) => t.rows.length > 0)) {
      blocks.push({ code: c.code, name: c.name, slug: c.slug, tables });
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Standings</h1>
        <p className="text-fg-muted">
          League and group tables across all competitions.
        </p>
      </div>

      {blocks.length > 0 ? (
        blocks.map((b) => (
          <section key={b.slug} className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <CompetitionBadge code={b.code} slug={b.slug} />
              <Link
                href={`/competitions/${b.slug}`}
                className="font-display text-xl font-bold text-fg hover:underline"
              >
                {b.name}
              </Link>
            </div>
            {b.tables.map((t) =>
              t.rows.length > 0 ? (
                <div key={t.label} className="flex flex-col gap-2">
                  {b.tables.filter((x) => x.rows.length > 0).length > 1 ? (
                    <h3 className="font-display text-sm font-bold text-fg-body">
                      {t.label}
                    </h3>
                  ) : null}
                  <StandingsTable rows={t.rows} />
                </div>
              ) : null,
            )}
          </section>
        ))
      ) : (
        <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-fg-muted">
          No standings available yet.
        </p>
      )}
    </div>
  );
}
