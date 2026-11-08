import { getManagerContext } from "@/server/manager";
import { ManagerAuction } from "./manager-auction";

export const metadata = { title: "Auction" };

export default async function DashboardAuctionPage() {
  const { team } = await getManagerContext();
  if (!team) return <p className="text-body text-fg-muted">You are not assigned to a club.</p>;
  return <ManagerAuction teamId={team.id} />;
}
