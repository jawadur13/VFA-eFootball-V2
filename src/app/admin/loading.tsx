import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
  TableSkeleton,
} from "@/components/skeletons";

/** The neutral admin fallback: a header, a filter row and a table. */
export default function Loading() {
  return (
    <LoadingShell label="Loading…">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-72" action="sm:w-36" />
      <FilterBarSkeleton controls={["sm:w-72"]} />
      <TableSkeleton columns={["w-32", "w-48", "w-24", "w-20"]} rows={8} />
    </LoadingShell>
  );
}
