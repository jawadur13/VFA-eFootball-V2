import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { TeamCrest } from "@/components/public/team-crest";

export const metadata = { title: "Teams — VFA" };

export default async function TeamsPage() {
  const supabase = await createClient();
  const { data: teams } = await supabase
    .from("teams")
    .select("id, name, short_name, slug, logo_url, managers(name)")
    .order("name");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Teams</h1>
        <p className="text-fg-muted">All clubs competing in the VFA.</p>
      </div>

      {teams && teams.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => {
            const manager = Array.isArray(t.managers)
              ? t.managers[0]
              : t.managers;
            return (
              <Link
                key={t.id}
                href={`/teams/${t.slug}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-bg-elev p-4 transition-colors hover:bg-bg-hover"
              >
                <TeamCrest name={t.name} logoUrl={t.logo_url} size={44} />
                <div className="flex flex-col">
                  <span className="font-medium text-fg">{t.name}</span>
                  <span className="text-xs text-fg-muted">
                    {manager?.name ? `Mgr: ${manager.name}` : t.short_name}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-fg-muted">
          No teams yet.
        </p>
      )}
    </div>
  );
}
