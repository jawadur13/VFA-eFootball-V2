import { requireManager } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { BrandingForm } from "./branding-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Dashboard — VFA Manager" };

type Socials = { twitter?: string; youtube?: string; discord?: string };

export default async function DashboardPage() {
  const profile = await requireManager();
  const supabase = await createClient();

  // Resolve the manager row for this profile, then their team + squad.
  const { data: manager } = await supabase
    .from("managers")
    .select("id, name")
    .eq("profile_id", profile.id)
    .single();

  const { data: team } = await supabase
    .from("teams")
    .select("id, name, short_name, bio, logo_url, socials")
    .eq("manager_id", manager?.id ?? "")
    .maybeSingle();

  if (!team) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold text-fg">
          Welcome{manager?.name ? `, ${manager.name}` : ""}
        </h1>
        <p className="text-fg-muted">
          You don&apos;t have a team assigned yet. An admin will link your
          account to a team shortly.
        </p>
      </div>
    );
  }

  const { data: players } = await supabase
    .from("players")
    .select("id, name, position, jersey_no, rating")
    .eq("team_id", team.id)
    .order("jersey_no", { nullsFirst: false });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">{team.name}</h1>
        <p className="text-sm text-fg-muted">{team.short_name}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Team branding</CardTitle>
        </CardHeader>
        <CardContent>
          <BrandingForm
            team={{
              id: team.id,
              bio: team.bio,
              logo_url: team.logo_url,
              socials: team.socials as Socials | null,
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Squad{" "}
            <span className="text-sm font-normal text-fg-muted">
              ({players?.length ?? 0})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">#</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Position</TableHead>
                <TableHead className="text-right">Rating</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {players && players.length > 0 ? (
                players.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="tnum text-fg-muted">
                      {p.jersey_no ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium text-fg">
                      {p.name}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{p.position}</Badge>
                    </TableCell>
                    <TableCell className="tnum text-right text-fg-muted">
                      {p.rating ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-fg-muted"
                  >
                    No players in your squad yet. Contact an admin to add
                    players.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <p className="mt-3 text-xs text-fg-muted">
            Squad is managed by admins. You can edit your team&apos;s branding
            above.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
