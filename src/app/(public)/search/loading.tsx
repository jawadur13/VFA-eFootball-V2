import { Skeleton } from "@/components/ui/skeleton";
import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
  SectionHeadingSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading search…">
      <PageHeaderSkeleton titleWidth="w-36" descriptionWidth="w-72" />
      <FilterBarSkeleton controls={["sm:w-96"]} />
      <div className="flex flex-col gap-8">
        {[0, 1].map((group) => (
          <section key={group} className="flex flex-col gap-3">
            <SectionHeadingSkeleton width="w-32" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-[66px] w-full rounded-xl" />
              ))}
            </div>
          </section>
        ))}
      </div>
    </LoadingShell>
  );
}
