import { creditFor, needsCredit } from "@/lib/photo-credits";

const LINK = "underline decoration-border underline-offset-2 hover:text-fg";

/**
 * The line under a player's photo that its licence asks for: who took it, the
 * licence, and that it was cropped. Nothing for a photo that asks for none.
 */
export function PhotoCredit({ photoUrl }: { photoUrl: string | null }) {
  const credit = creditFor(photoUrl);
  if (!credit || !needsCredit(credit.licence)) return null;
  return (
    <p className="text-small text-fg-subtle">
      Photo:{" "}
      <a href={credit.source} target="_blank" rel="noopener" className={LINK}>
        {credit.author}
      </a>
      ,{" "}
      <a href={credit.licenceUrl ?? credit.source} target="_blank" rel="license noopener" className={LINK}>
        {credit.licence}
      </a>
      , cropped
    </p>
  );
}
