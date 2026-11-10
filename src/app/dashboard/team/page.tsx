import { getManagerContext } from "@/server/manager";
import { BrandingForm } from "../branding-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { NoClub } from "../no-club";

export const metadata = { title: "Club branding" };

export default async function DashboardTeamPage() {
  const { team } = await getManagerContext();

  if (!team) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Club branding" />
        <NoClub />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Club branding"
        description={
          <>
            Bio, social links and crest for {team.name}. Everything else about the club —
            its name, squad and fixtures — is managed by the VFA admins.
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{team.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <BrandingForm
            team={{
              id: team.id,
              bio: team.bio,
              logo_url: team.logoUrl,
              socials: team.socials,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
