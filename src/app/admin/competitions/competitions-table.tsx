import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import { ListCard } from "@/components/admin/list-card";
import { statusLabel } from "@/lib/labels";

export type CompetitionRow = {
  id: string;
  code: string;
  name: string;
  slug: string;
  format: string;
  status: string;
};

const FORMAT_LABEL: Record<string, string> = {
  round_robin: "Double round-robin",
  swiss_ko: "Swiss + Knockout",
  groups_ko: "Groups + Knockout",
  knockout: "Knockout",
};

const STATUS_VARIANT: Record<string, "success" | "secondary" | "outline"> = {
  draft: "outline",
  active: "success",
  completed: "secondary",
};

/** Each competition's own colour, where the kit has one. */
const CODE_VARIANT: Record<string, "vpl" | "vcl" | "vcc" | "vss"> = {
  VPL: "vpl",
  VCL: "vcl",
  VCC: "vcc",
  VSS: "vss",
};

const formatOf = (c: CompetitionRow) => FORMAT_LABEL[c.format] ?? statusLabel(c.format);

function CodeBadge({ c }: { c: CompetitionRow }) {
  return <Badge variant={CODE_VARIANT[c.code] ?? "outline"}>{c.code}</Badge>;
}

function StatusBadge({ c }: { c: CompetitionRow }) {
  return <Badge variant={STATUS_VARIANT[c.status] ?? "outline"}>{statusLabel(c.status)}</Badge>;
}

function Manage({ c }: { c: CompetitionRow }) {
  return (
    <Button asChild variant="ghost" size="sm">
      <Link href={`/admin/competitions/${c.slug}`} aria-label={`Manage ${c.name}`}>
        Manage →
      </Link>
    </Button>
  );
}

const COLUMNS: Column<CompetitionRow>[] = [
  { key: "code", priority: 2, header: "Code", cell: (c) => <CodeBadge c={c} /> },
  {
    key: "name",
    priority: 1,
    header: "Name",
    cell: (c) => <span className="font-medium text-fg">{c.name}</span>,
  },
  {
    key: "format",
    priority: 3,
    header: "Format",
    cell: (c) => <span className="text-fg-muted">{formatOf(c)}</span>,
  },
  { key: "status", priority: 2, header: "Status", cell: (c) => <StatusBadge c={c} /> },
  {
    key: "manage",
    priority: 1,
    align: "right",
    header: "Manage",
    cell: (c) => <Manage c={c} />,
  },
];

export function CompetitionsTable({ competitions }: { competitions: CompetitionRow[] }) {
  return (
    <ResponsiveTable
      caption="Competitions this season"
      columns={COLUMNS}
      rows={competitions}
      rowKey={(c) => c.id}
      cardBreakpoint="md"
      emptyText="No competitions in the current season yet. They are created with the season."
      renderCard={(c) => (
        <ListCard
          title={
            <span className="flex flex-wrap items-center gap-2">
              <CodeBadge c={c} />
              {c.name}
            </span>
          }
          badge={<StatusBadge c={c} />}
          meta={formatOf(c)}
          actions={<Manage c={c} />}
        />
      )}
    />
  );
}
