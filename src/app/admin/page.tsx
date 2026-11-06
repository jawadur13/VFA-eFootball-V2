import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { requireAdmin } from "@/server/auth";
import { buildOverview } from "@/server/admin/overview";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/public/empty-state";
import { cn } from "@/lib/utils";
import { formatLeague } from "@/lib/league-time";

export const metadata = { title: { absolute: "Overview — VFA Admin" } };

/**
 * What wants doing, not what exists.
 *
 * The old overview counted clubs, players and managers — all true, none of it
 * anything to act on. Each card here is an open loop and a link to the screen
 * that closes it, and each is gated by the capability that would let this
 * admin close it.
 */
export default async function AdminOverviewPage() {
  const actor = await requireAdmin();
  const { seasonName, gameweekLabel, items, recent } = await buildOverview(actor);

  const outstanding = items.filter((item) => item.needsAttention);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Overview"
        description={
          seasonName
            ? "Everything below is an open loop. A zero means nothing is waiting."
            : "No season is running yet."
        }
        meta={
          seasonName ? (
            <span className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{seasonName}</Badge>
              {gameweekLabel ? <Badge>{gameweekLabel}</Badge> : null}
            </span>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState>
          {seasonName
            ? "Nothing here needs your attention."
            : "Create and activate a season to get started."}
        </EmptyState>
      ) : (
        <>
          {outstanding.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl bg-bg-elev p-4 text-body text-fg-body shadow-e1">
              <Check className="size-5 shrink-0 text-success" />
              Everything is up to date — no results outstanding, no ties to decide,
              nothing waiting to be published.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Link
                key={item.href + item.label}
                href={item.href}
                className={cn(
                  "group flex flex-col gap-1 rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors hover:bg-bg-raised",
                  item.needsAttention && "comp-edge",
                )}
                style={
                  item.needsAttention
                    ? { ["--comp" as string]: "var(--warning)" }
                    : undefined
                }
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-small text-fg-subtle">{item.label}</span>
                  <ArrowRight className="size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" />
                </span>
                <span
                  className={cn(
                    "text-display font-display",
                    item.needsAttention ? "text-fg" : "text-fg-muted",
                  )}
                >
                  {item.count}
                </span>
                <span className="text-small text-fg-subtle">{item.hint}</span>
              </Link>
            ))}
          </div>
        </>
      )}

      {recent.length > 0 ? (
        <section className="flex flex-col gap-4">
          <SectionHeader
            title="Recently"
            description="Every change is recorded, so “who changed that score?” has an answer."
            action={
              <Link
                href="/admin/audit"
                className="text-body text-accent-blue hover:underline"
              >
                Full activity log →
              </Link>
            }
          />
          <ul className="flex flex-col rounded-xl bg-bg-elev shadow-e1">
            {recent.map((entry, index) => (
              <li
                key={index}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 last:border-0"
              >
                <span className="text-body text-fg-body">{entry.action}</span>
                <span className="text-small text-fg-subtle">
                  {entry.actor} · {formatLeague(entry.at, "datetime")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
