import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
  SectionHeadingSkeleton,
  TableSkeleton,
  TextCardSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading honours…" className="gap-8">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-full max-w-2xl" />
      <FilterBarSkeleton controls={["sm:w-72"]} />
      <section className="flex flex-col gap-3">
        <SectionHeadingSkeleton width="w-48" />
        <TableSkeleton columns={["w-6", "w-40", "w-10", "w-10", "w-32"]} rows={5} />
      </section>
      {[0, 1].map((season) => (
        <section key={season} className="flex flex-col gap-3">
          <SectionHeadingSkeleton width="w-36" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <TextCardSkeleton key={index} lines={3} />
            ))}
          </div>
        </section>
      ))}
    </LoadingShell>
  );
}
