import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { TeamCrest } from "@/components/public/team-crest";

export const metadata = { title: "Manager — VFA" };

export default async function ManagerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: manager } = await supabase
    .from("managers")
    .select("id, name, nickname, bio, teams(name, slug, logo_url)")
    .eq("id", id)
    .maybeSingle();
  if (!manager) notFound();

  const team = Array.isArray(manager.teams) ? manager.teams[0] : manager.teams;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-bg-elev p-6">
        <div className="flex size-20 items-center justify-center rounded-full bg-bg-hover font-display text-2xl font-bold text-fg-body">
          {manager.name[0]}
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold text-fg">
            {manager.name}
          </h1>
          {manager.nickname ? (
            <p className="text-fg-muted">“{manager.nickname}”</p>
          ) : null}
          {team ? (
            <Link
              href={`/teams/${team.slug}`}
              className="flex items-center gap-2 text-sm text-accent-blue hover:underline"
            >
              <TeamCrest name={team.name} logoUrl={team.logo_url} size={20} />
              {team.name}
            </Link>
          ) : (
            <span className="text-sm text-fg-subtle">No team assigned</span>
          )}
        </div>
      </div>

      {manager.bio ? (
        <p className="whitespace-pre-line text-fg-body">{manager.bio}</p>
      ) : (
        <p className="text-fg-muted">No bio yet.</p>
      )}
    </div>
  );
}
