import {
  LoadingShell,
  PageHeaderSkeleton,
  SectionHeadingSkeleton,
  TableSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading standings…" className="gap-8">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-96" />
      {[0, 1].map((section) => (
        <section key={section} className="flex flex-col gap-4">
          <SectionHeadingSkeleton width="w-56" />
          <TableSkeleton columns={["w-6", "w-48", "w-10", "w-10", "w-10", "w-10"]} rows={6} />
        </section>
      ))}
    </LoadingShell>
  );
}
