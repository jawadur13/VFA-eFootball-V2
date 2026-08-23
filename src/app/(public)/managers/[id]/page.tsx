import Link from "next/link";
import { RemoteImage } from "@/components/public/remote-image";
import { notFound } from "next/navigation";
import { getManager } from "@/server/public/teams";
import { TeamCrest } from "@/components/public/team-crest";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
      title,
      description,
      type: "profile",
      images: manager?.photo_url ? [manager.photo_url] : undefined,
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
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-bg-elev p-6">
        {manager.photo_url ? (
          <RemoteImage
            src={manager.photo_url}
            alt=""
            width={80}
            height={80}
            className="size-20 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-20 items-center justify-center rounded-full border border-border bg-bg-hover font-display text-2xl font-bold text-fg-body">
            {manager.name.charAt(0)}
          </span>
        )}
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold break-words text-fg sm:text-3xl">
            {manager.name}
            {manager.nickname ? (
              <span className="ml-2 font-normal text-fg-muted">
                &ldquo;{manager.nickname}&rdquo;
              </span>
            ) : null}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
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
          </div>
        </div>
      </div>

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
              className="rounded-md border border-border px-3 py-1.5 text-sm text-fg-body hover:bg-bg-elev"
            >
              {key}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
