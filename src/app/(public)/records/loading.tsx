import {
  LoadingShell,
  FilterBarSkeleton,
  PageHeaderSkeleton,
  SectionHeadingSkeleton,
  StatTilesSkeleton,
  TableSkeleton,
  TextCardSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading records…" className="gap-10">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-full max-w-2xl" />
      <StatTilesSkeleton />
      {[2, 3, 3, 3].map((columns, section) => (
        <section key={section} className="flex flex-col gap-4">
          <SectionHeadingSkeleton width="w-56" />
          <div
            className={
              columns === 2
                ? "grid grid-cols-1 gap-3 md:grid-cols-2"
                : "grid grid-cols-1 gap-3 md:grid-cols-3"
            }
          >
            {Array.from({ length: columns }).map((_, index) => (
              <TextCardSkeleton key={index} lines={section === 0 ? 5 : section === 3 ? 10 : 3} />
            ))}
          </div>
        </section>
      ))}
      <section className="flex flex-col gap-4">
        <SectionHeadingSkeleton width="w-64" />
        <FilterBarSkeleton controls={["sm:w-72"]} />
        <div className="overflow-x-auto rounded-xl">
          <TableSkeleton
            className="min-w-[720px]"
            columns={["w-6", "w-40", ...Array.from({ length: 9 }, () => "w-10")]}
            rows={8}
          />
        </div>
      </section>
    </LoadingShell>
  );
}
