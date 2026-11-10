import { WebHeader } from "@/components/web-shell/web-header";
import { getHeaderData } from "@/components/web-shell/site-data";

/**
 * The public site's header — the website shell's (spec §4.2). The app hides it
 * (`app:hidden`) and shows its own bars instead.
 *
 * A server component so the mega menus can show crests and competition logos:
 * the clubs, the four competitions and, off-season, the archive to pin all come
 * from existing cached reads, then the interactive header renders on the client.
 * The layout suspends it, because the client half reads the URL.
 */
export async function PublicNav() {
  const data = await getHeaderData();
  return <WebHeader {...data} />;
}
