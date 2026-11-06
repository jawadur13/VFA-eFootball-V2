import { listSeasons } from "@/server/public/seasons";
import { ChatWidget } from "./chat-widget";

/**
 * The widget, told how many seasons are on record.
 *
 * `listSeasons` is cached and already read by the archive pages, so this adds
 * no per-request round trip. If it fails the widget still renders, with a
 * subtitle that states no number.
 */
export async function ChatWidgetLoader() {
  let seasonCount: number | null = null;
  try {
    seasonCount = (await listSeasons()).length;
  } catch {
    seasonCount = null;
  }
  return <ChatWidget seasonCount={seasonCount} />;
}
