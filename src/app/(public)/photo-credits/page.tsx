import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { creditsInUse } from "@/lib/photo-credits";
import { listPlayers } from "@/server/public/teams";

export const metadata: Metadata = {
  title: "Photo credits",
  description: "Who took the player photos on the VFA site, and the licence each one is shared under.",
};

const LINK =
  "text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center";

export default async function PhotoCreditsPage() {
  const credits = creditsInUse((await listPlayers()).map((player) => player.photoUrl));
  return (
    <PageContainer kind="reading" className="flex flex-col gap-6">
      <PageHeader
        title="Photo credits"
        description="Most of the player photos come from Wikimedia Commons. Thank you to everyone who took them and shared them."
      />
      <p className="text-body text-fg-muted">
        {credits.length} photos, each cropped to the face and made smaller. A photo shared under CC
        BY-SA keeps that licence here.
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-xl bg-bg-elev shadow-e1">
        {credits.map((credit) => (
          <li
            key={credit.file}
            className="flex flex-col gap-x-4 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between"
          >
            <span className="font-medium text-fg">{credit.player}</span>
            <span className="flex flex-wrap items-baseline gap-x-3 text-small text-fg-muted sm:justify-end sm:text-right">
              <span>{credit.author}</span>
              {credit.licenceUrl ? (
                <a href={credit.licenceUrl} rel="license noopener" target="_blank" className={LINK}>
                  {credit.licence}
                </a>
              ) : (
                <span>{credit.licence}</span>
              )}
              <a
                href={credit.source}
                rel="noopener"
                target="_blank"
                aria-label={`Original photo of ${credit.player} on Wikimedia Commons`}
                className={LINK}
              >
                Original
              </a>
            </span>
          </li>
        ))}
      </ul>
    </PageContainer>
  );
}
