import Link from "next/link";
import { notFound } from "next/navigation";
import { getManager } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { Badge } from "@/components/ui/badge";
import { EntityHeader } from "@/components/ui/page-header";
import { ProfilePhoto } from "@/components/public/profile-photo";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const manager = await getManager(id);
  const title = `${manager?.name ?? "Manager"} — VFA`;
  const description = manager
    ? `${manager.name}${manager.nickname ? ` (${manager.nickname})` : ""} — VFA manager profile.`
    : undefined;
  return {
    title,
    description,
    openGraph: {
      ...OG_BASE,
      title,
      description,
      type: "profile",
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function ManagerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const manager = await getManager(id);
  if (!manager) notFound();

  const team = manager.teams;
  const socials = (manager.socials ?? {}) as Record<string, string>;
  const socialEntries = Object.entries(socials).filter(([, value]) => value);

  return (
    <div className="flex flex-col gap-6">
      <EntityHeader
        media={<ProfilePhoto src={manager.photo_url} fallback={manager.name.charAt(0)} />}
        title={
          <>
            {manager.name}
            {manager.nickname ? (
              <span className="ml-2 font-normal text-fg-muted">
                &ldquo;{manager.nickname}&rdquo;
              </span>
            ) : null}
          </>
        }
        meta={
          <>
            {team ? (
              <Link
                href={`/teams/${team.slug}`}
                className="flex items-center gap-2 text-accent-blue hover:underline"
              >
                <TeamCrest name={team.name} logoUrl={team.logo_url} size={20} />
                {team.name}
              </Link>
            ) : (
              <span>Not currently managing a club</span>
            )}
            {manager.status === "retired" ? (
              <Badge variant="outline">Retired</Badge>
            ) : null}
          </>
        }
      />

      {manager.bio ? (
        <p className="whitespace-pre-line text-fg-body">{manager.bio}</p>
      ) : null}

      {socialEntries.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {socialEntries.map(([key, value]) => (
            <a
              key={key}
              href={value}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-input px-3 py-1.5 text-body text-fg-body hover:bg-bg-elev"
            >
              {key}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
