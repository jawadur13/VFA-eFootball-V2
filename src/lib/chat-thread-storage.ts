import type { ThreadMessage } from "./chat-history";

const KEY = "vfa-chat-thread";
const MAX_MESSAGES = 40;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SavedThread = { sessionId: string; messages: ThreadMessage[] };

/** Only settled turns are worth keeping: no empty placeholder for an answer still arriving. */
function settled(messages: ThreadMessage[]): ThreadMessage[] {
  return messages.filter((m) => m.text.trim().length > 0).slice(-MAX_MESSAGES);
}

function isMessage(value: unknown): value is ThreadMessage {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (m.role === "user" || m.role === "model") && typeof m.text === "string";
}

/** Never throws: storage can be missing, full or blocked (private windows). */
export function saveThread(store: Store | null, thread: SavedThread): void {
  try {
    if (!store) return;
    const messages = settled(thread.messages);
    if (messages.length === 0) {
      store.removeItem(KEY);
      return;
    }
    store.setItem(KEY, JSON.stringify({ sessionId: thread.sessionId, messages }));
  } catch {
    // The thread simply does not survive a reload.
  }
}

export function loadThread(store: Store | null): SavedThread | null {
  try {
    if (!store) return null;
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { sessionId, messages } = parsed as { sessionId?: unknown; messages?: unknown };
    if (typeof sessionId !== "string" || !Array.isArray(messages)) return null;
    const kept = messages.filter(isMessage);
    return kept.length > 0 ? { sessionId, messages: settled(kept) } : null;
  } catch {
    return null;
  }
}
