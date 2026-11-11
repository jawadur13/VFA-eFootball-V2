"use client";
import { SPONSOR, sponsorShown } from "@/lib/sponsor";
import { CashlyMark } from "@/components/sponsor/cashly-mark";
import { PartnerLink, PartnerLockup } from "@/components/sponsor/partner";
import { fill, L, type Lang } from "../lib/i18n";

/**
 * The partner bar under the auction's status card: "Season 09 Auction ·
 * Official partner: Cashly" and a link to Cashly. Markup only — it reads
 * nothing from the auction and changes nothing in it. A fixed minimum height
 * (56px, two lines on a phone) so the cards below never move when it renders.
 */
export function AuctionPartnerBar({ lang }: { lang: Lang }) {
  if (!sponsorShown("auctionBar")) return null;
  const t = L[lang];
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-bg-elev px-4 py-2 shadow-e1">
      <p className="flex min-w-0 items-center gap-2.5 text-small text-fg-muted">
        <CashlyMark animate className="size-8" />
        <span className="min-w-0">
          {t.partnerBar} <strong className="font-semibold tracking-tight text-fg">{SPONSOR.name}</strong>
        </span>
      </p>
      <PartnerLink
        newTab={t.newTab}
        className="inline-flex items-center rounded-md text-small font-medium text-accent-blue hover:underline sm:ml-auto"
      >
        {fill(t.partnerCta, { name: SPONSOR.name })}
      </PartnerLink>
    </div>
  );
}

/**
 * The projector corner (1920px and up only): a large lockup with Cashly's
 * address, in the flow under the clubs and bids so it can never cover the
 * player or the countdown.
 */
export function ProjectorPartner({ lang }: { lang: Lang }) {
  if (!sponsorShown("projector")) return null;
  const t = L[lang];
  return (
    <div className="hidden justify-end min-[1920px]:flex">
      <PartnerLink newTab={t.newTab} className="rounded-xl">
        <PartnerLockup
          size="lg"
          label={t.partnerLabel}
          extra={<span className="text-subtitle text-fg-muted">cashly.mvp.bd</span>}
        />
      </PartnerLink>
    </div>
  );
}
