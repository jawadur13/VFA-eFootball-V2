import Link from "next/link";
import { getManagerContext } from "@/server/manager";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "My profile — VFA Manager" };

export default async function DashboardProfilePage() {
  const { manager } = await getManagerContext();

  if (!manager) {
    return (
      <PageHeader
        title="My profile"
        description="Your login is not linked to a manager profile yet. An admin will do that shortly."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My profile"
        description="Your photograph, your nickname and how people reach you. This is what the league sees."
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/managers/${manager.id}`}>View public page</Link>
          </Button>
        }
      />
      <ProfileForm manager={manager} />
    </div>
  );
}
