"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { STORE, SPONSOR_REL } from "@/lib/sponsor";
import { Tr, useTr } from "@/components/public/tr";

/*
  The store sponsor (shop.jawadurrafid, "Official Store Partner") in three
  shapes. Each is a step quieter than Cashly's: smaller marks, VFA's own
  surface, no animation. Every link opens STORE.url in a new tab, marked
  `sponsored`. Copy lives in lib/labels-i18n.ts.
*/

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The SJ mark on a deep navy tile (the shop's own background), sized by the
 * caller's `size-*` class. Decorative: the text beside it names the shop.
 */
export function StoreMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-[25%] bg-linear-to-br from-store-navy-from to-store-navy-to",
        className,
      )}
    >
      <Image src={STORE.markSrc} alt="" fill sizes="80px" className="object-contain p-[14%]" />
    </span>
  );
}

/** The anchor every store placement uses: its URL, a new tab, "sponsored", 44px on touch. */
export function StoreLink({
  className,
  children,
  ownFocus = false,
}: {
  className?: string;
  children: React.ReactNode;
  /** The caller draws its own focus indicator (an inset ring in a list row). */
  ownFocus?: boolean;
}) {
  const t = useTr();
  return (
    <a
      href={STORE.url}
      target="_blank"
      rel={SPONSOR_REL}
      className={cn("pointer-coarse:min-h-11", !ownFocus && FOCUS, className)}
    >
      {children}
      <span className="sr-only"> {t("(opens in a new tab)")}</span>
    </a>
  );
}

/** The mark, the small "Official Store Partner" label and the shop's name. Wrap it in StoreLink. */
export function StoreLockup({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <StoreMark className="size-7" />
      <span className="flex min-w-0 flex-col">
        <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
          <Tr en={STORE.label} />
        </span>{" "}
        <span className="text-body font-semibold leading-tight tracking-tight text-fg">{STORE.name}</span>
      </span>
    </span>
  );
}

/**
 * A compact card that is one link: the mark, the label and name, what the shop
 * sells, and "Visit the shop". Half the weight of Cashly's card on purpose.
 */
export function StoreCard({ className }: { className?: string }) {
  return (
    <StoreLink
      className={cn(
        "group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-bg-elev px-4 py-3 shadow-e1 transition-colors hover:bg-bg-hover",
        className,
      )}
    >
      <StoreMark className="size-10" />
      <span className="flex min-w-0 flex-1 basis-48 flex-col">
        <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
          <Tr en={STORE.label} />
        </span>{" "}
        <span className="text-body text-fg-muted">
          <span className="font-semibold text-fg">{STORE.name}</span> · <Tr en={STORE.line} />
        </span>
      </span>{" "}
      {/* Under the words on a phone (lined up with them), at the end of the row from sm. */}
      <span className="basis-full pl-14 text-small font-medium text-accent-blue group-hover:underline sm:basis-auto sm:pl-0">
        <Tr en="Visit the shop" /> →
      </span>
    </StoreLink>
  );
}
