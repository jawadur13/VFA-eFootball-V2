import { requireAdmin, can } from "@/server/auth";
import { NoAccess } from "@/components/admin/no-access";
import { listChatLog, chatSummary } from "@/server/admin/chat-log";
import { IP_RETENTION_DAYS } from "@/server/limits";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { Pagination, parsePage } from "@/components/public/pagination";
import { Badge } from "@/components/ui/badge";
import { formatLeague } from "@/lib/league-time";
import { carryParams, firstPageHref } from "@/lib/list-params";
import { SearchNoMatches } from "@/components/ui/no-matches";
import Link from "next/link";

export const metadata = { title: "Assistant" };

const when = {
  format: (value: string | Date) => formatLeague(value, "datetime"),
};

/**
 * What visitors asked the assistant, and what it said back.
 *
 * **Read the refusals first.** They are the reason this page exists. An
 * answered question tells you the thing works; a refused one is either somebody
 * asking a perfectly fair question that a too-suspicious prompt turned down —
 * which is a bug, and one that is invisible everywhere else, because the person
 * who hit it simply went away — or somebody finding out what the assistant will
 * do. The filter defaults to everything, but the first thing worth clicking is
 * "Refused".
 *
 * Behind `chat.read`, which is also what the table's own RLS policy asks for,
 * so this page and Postgres agree about who may read it rather than the page
 * being the only thing in the way.
 */
export default async function AdminChatPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; outcome?: string; page?: string }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "chat.read")) return <NoAccess capability="chat.read" />;

  const params = await searchParams;
  const page = parsePage(params.page);

  const [{ rows, hasMore }, summary] = await Promise.all([
    listChatLog({ ...params, page }),
    chatSummary(),
  ]);


  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Assistant"
        description={`Every question put to the VFA Assistant. Addresses are cleared after ${IP_RETENTION_DAYS} days; the questions stay.`}
      />

      {/*
        The last thousand exchanges, in five numbers. Enough to answer "is it
        working, is it being used, and is it saying no too often" without
        reading a single row.
      */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Recent" value={summary.total} />
        <Stat label="Answered" value={summary.answered} />
        <Stat label="Refused" value={summary.refused} />
        <Stat label="In Bangla" value={summary.bangla} />
        <Stat
          label="Typical wait"
          value={summary.medianLatency === null ? "—" : `${(summary.medianLatency / 1000).toFixed(1)}s`}
        />
      </dl>

      <FilterBar params={["q", "outcome"]} search={<SearchInput placeholder="Search questions and answers…" />}>
        <FilterSelect
          param="outcome"
          label="Outcome"
          allLabel="Any outcome"
          options={[
            { value: "answered", label: "Answered" },
            { value: "partial", label: "Cut off" },
            { value: "refused", label: "Refused" },
            { value: "rate_limited", label: "Rate limited" },
            { value: "error", label: "Error" },
          ]}
        />
      </FilterBar>

      {rows.length === 0 && page > 1 ? (
        <EmptyState>
          Nothing on this page.{" "}
          <Link href={firstPageHref("/admin/chat", params)} className="text-accent-blue hover:underline">
            Back to the first page
          </Link>
          .
        </EmptyState>
      ) : rows.length === 0 && params.q?.trim() && summary.total > 0 ? (
        <SearchNoMatches query={params.q} filtered={Boolean(params.outcome)} />
      ) : rows.length === 0 ? (
        <EmptyState>
          {params.outcome
            ? "Nothing matches that outcome."
            : "Nobody has asked the assistant anything yet."}
        </EmptyState>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1"
            >
              <div className="flex flex-wrap items-center gap-2 text-small text-fg-subtle">
                <Badge variant={badgeFor(row.outcome)}>{label(row.outcome)}</Badge>
                <span>{when.format(new Date(row.createdAt))}</span>
                {row.language === "bn" ? <span>· Bangla</span> : null}
                {row.latencyMs !== null ? (
                  <span>· {(row.latencyMs / 1000).toFixed(1)}s</span>
                ) : null}
                {row.tokensIn !== null ? (
                  <span>
                    · {row.tokensIn.toLocaleString()} in / {row.tokensOut?.toLocaleString() ?? 0} out
                  </span>
                ) : null}
                {row.ip ? (
                  <span>· {row.ip}</span>
                ) : row.ipHash ? (
                  <span title="Salted hash of the address">· #{row.ipHash.slice(0, 8)}</span>
                ) : null}
                {/*
                  The session, shortened. Enough to see that four questions in a
                  row came from one conversation, which is what makes a thread
                  legible; the whole UUID would just be noise.
                */}
                <span>· {row.sessionId.slice(0, 8)}</span>
              </div>

              <p className="text-body font-medium break-words text-fg">{row.question}</p>

              {row.answer ? (
                <p className="text-small break-words whitespace-pre-wrap text-fg-body">
                  {row.answer}
                </p>
              ) : null}

              {row.refusalReason ? (
                /*
                  The column is named for refusals and now carries the reason a
                  request failed as well, so the label follows the outcome
                  rather than the column. An error row reading "Refused:
                  overloaded" says two contradictory things at once.
                */
                <p className="text-small break-words text-fg-muted">
                  <span className="text-fg-subtle">
                    {row.outcome === "refused" ? "Refused" : "Why"}:{" "}
                  </span>
                  {row.refusalReason}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      <Pagination
        basePath="/admin/chat"
        page={page}
        hasMore={hasMore}
        params={carryParams(params, ["q", "outcome"])}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-bg-elev p-3 shadow-e1">
      <dt className="text-small text-fg-muted">{label}</dt>
      <dd className="text-h3 font-semibold text-fg">
        {typeof value === "number" ? value.toLocaleString() : value}
      </dd>
    </div>
  );
}

function label(outcome: string): string {
  switch (outcome) {
    case "answered":
      return "Answered";
    case "partial":
      return "Cut off";
    case "refused":
      return "Refused";
    case "rate_limited":
      return "Rate limited";
    default:
      return "Error";
  }
}

function badgeFor(outcome: string) {
  if (outcome === "answered") return "secondary" as const;
  if (outcome === "refused" || outcome === "partial") return "outline" as const;
  return "destructive" as const;
}
