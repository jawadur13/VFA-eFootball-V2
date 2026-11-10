import { currentLot, type Snapshot } from "./snapshot";

export type LeadStatus =
  | { kind: "leading"; amount: number }
  | { kind: "outbid"; amount: number; byTeamId: string }
  | { kind: "none" };

/** Where one club stands on the player now up. */
export function leadStatus(snap: Snapshot, teamId: string): LeadStatus {
  const lot = currentLot(snap);
  if (!lot || lot.status !== "live" || lot.top_bid_tenths === null || !lot.top_team_id) return { kind: "none" };
  if (lot.top_team_id === teamId) return { kind: "leading", amount: lot.top_bid_tenths };
  const bid = snap.bids.some((b) => b.lot_id === lot.id && b.team_id === teamId && !b.void);
  return bid ? { kind: "outbid", amount: lot.top_bid_tenths, byTeamId: lot.top_team_id } : { kind: "none" };
}