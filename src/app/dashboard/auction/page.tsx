import { getManagerContext } from "@/server/manager";
import { PageHeader } from "@/components/ui/page-header";
import { NoClub } from "../no-club";
import { ManagerAuction } from "./manager-auction";

export const metadata = { title: "Auction" };

export default async function DashboardAuctionPage() {
  const { team } = await getManagerContext();
  if (!team) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Auction" />
        <NoClub />
      </div>
    );
  }
  return <ManagerAuction teamId={team.id} />;
}
