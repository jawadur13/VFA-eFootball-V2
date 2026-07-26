import Link from "next/link";
import { Shield, Users, UserCog } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Overview — VFA Admin" };

export default async function AdminOverviewPage() {
  const supabase = await createClient();

  const [teams, players, managers] = await Promise.all([
    supabase.from("teams").select("id", { count: "exact", head: true }),
    supabase.from("players").select("id", { count: "exact", head: true }),
    supabase.from("managers").select("id", { count: "exact", head: true }),
  ]);

  const cards = [
    { label: "Teams", count: teams.count ?? 0, href: "/admin/teams", Icon: Shield },
    { label: "Players", count: players.count ?? 0, href: "/admin/players", Icon: Users },
    { label: "Managers", count: managers.count ?? 0, href: "/admin/managers", Icon: UserCog },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">Overview</h1>
        <p className="text-sm text-fg-muted">
          Manage teams, players, and manager accounts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map(({ label, count, href, Icon }) => (
          <Link key={href} href={href}>
            <Card className="transition-colors hover:bg-bg-hover">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-fg-muted">
                  {label}
                </CardTitle>
                <Icon className="size-4 text-accent-blue" />
              </CardHeader>
              <CardContent>
                <span className="font-display text-3xl font-bold text-fg tnum">
                  {count}
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
