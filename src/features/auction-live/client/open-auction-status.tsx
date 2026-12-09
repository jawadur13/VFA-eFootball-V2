"use client";

import { createContext } from "react";

export type OpenAuctionStatus = "setup" | "live" | "paused" | "finished";

/** The statuses a browser has to follow live. */
export const LIVE_STATUSES: ReadonlySet<OpenAuctionStatus> = new Set(["setup", "live", "paused"]);

/**
 * Whether the browser has to read and follow the auction itself: when the
 * server gave no answer, or its answer is an auction that can still change
 * without the page being rebuilt.
 */
export function followsLive(server: OpenAuctionStatus | null | undefined): boolean {
  return server === undefined || (server !== null && LIVE_STATUSES.has(server));
}

/**
 * The auction status the server read for this page (`getOpenAuctionStatus`).
 * `undefined` means no server value: the hook then reads it in the browser, as
 * the dashboard does.
 */
export const ServerAuctionStatus = createContext<OpenAuctionStatus | null | undefined>(undefined);

export function ServerAuctionStatusProvider({
  status,
  children,
}: {
  status: OpenAuctionStatus | null;
  children: React.ReactNode;
}) {
  return <ServerAuctionStatus.Provider value={status}>{children}</ServerAuctionStatus.Provider>;
}
