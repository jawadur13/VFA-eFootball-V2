import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { getCurrentSeason } from "@/server/public/seasons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Competitions — VFA Admin" };

const FORMAT_LABEL: Record<string, string> = {
  round_robin: "Double round-robin",
  swiss_ko: "Swiss + Knockout",
  groups_ko: "Groups + Knockout",
  knockout: "Knockout",
};

const STATUS_VARIANT: Record<string, "secondary" | "default" | "outline"> = {
  draft: "outline",
  active: "default",
  completed: "secondary",
};

export default async function AdminCompetitionsPage() {
  const actor = await requireAdmin();
  if (!can(actor, "competitions.manage"))
    return <NoAccess capability="competitions.manage" />;
  const supabase = await authedClient();
  const season = await getCurrentSeason();

  const { data: competitions } = await supabase
    .from("competitions")
    .select("id, code, name, slug, format, status")
    .eq("season_id", season?.id ?? "00000000-0000-0000-0000-000000000000")
    .order("code");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Competitions"
        description="Configure format, participants, stages and fixtures for each of the four VFA competitions."
      />

      <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Format</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-28 sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)] text-right">Manage</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {competitions?.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="text-subtitle font-display text-comp-vcl">
                  {c.code}
                </TableCell>
                <TableCell className="font-medium text-fg">{c.name}</TableCell>
                <TableCell className="text-fg-muted">
                  {FORMAT_LABEL[c.format] ?? c.format}
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[c.status] ?? "outline"}>
                    {c.status}
                  </Badge>
                </TableCell>
                <TableCell className="sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)] text-right">
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/admin/competitions/${c.slug}`}>Manage →</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
