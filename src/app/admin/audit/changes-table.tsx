import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";

export type Change = { field: string; label: string; before: string; after: string };

/** Values can be a whole paragraph; they wrap rather than widening the row. */
const wrap = "block max-w-64 whitespace-normal break-words";

const COLUMNS: Column<Change>[] = [
  {
    key: "what",
    priority: 1,
    header: "What",
    cell: (c) => <span className={`${wrap} font-medium text-fg-body`}>{c.label}</span>,
  },
  {
    key: "was",
    priority: 1,
    header: "Was",
    cell: (c) => <span className={`${wrap} text-fg-muted`}>{c.before}</span>,
  },
  {
    key: "now",
    priority: 1,
    header: "Is now",
    cell: (c) => <span className={`${wrap} text-fg`}>{c.after}</span>,
  },
];

/**
 * One entry's before-and-after. Three columns side by side from a 28rem
 * container; on a phone each change stacks as its own small block, so a long
 * value never sends the page sideways.
 */
export function ChangesTable({ changes, caption }: { changes: Change[]; caption: string }) {
  return (
    <ResponsiveTable
      caption={caption}
      columns={COLUMNS}
      rows={changes}
      rowKey={(c) => c.field}
      cardBreakpoint="md"
      // A long value wraps over several lines; its label stays on the first.
      className="[&_td]:align-top"
      renderCard={(c) => (
        <dl className="flex flex-col gap-1 rounded-lg bg-bg-raised px-3 py-2 text-small">
          <dt className="font-medium text-fg-body">{c.label}</dt>
          <dd className="flex flex-col gap-0.5">
            <span className="break-words text-fg-muted">
              <span className="text-fg-subtle">Was </span>
              {c.before}
            </span>
            <span className="break-words text-fg">
              <span className="text-fg-subtle">Is now </span>
              {c.after}
            </span>
          </dd>
        </dl>
      )}
    />
  );
}
