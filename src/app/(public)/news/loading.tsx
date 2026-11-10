import { Skeleton } from "@/components/ui/skeleton";
import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading news…">
      <PageHeaderSkeleton titleWidth="w-32" descriptionWidth="w-80" />
      <FilterBarSkeleton controls={["sm:w-72"]} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col overflow-hidden rounded-xl bg-bg-elev shadow-e1 lg:flex-row">
          <Skeleton className="aspect-video w-full rounded-none sm:aspect-[21/9] lg:h-auto lg:min-h-72 lg:w-3/5" />
          <div className="flex flex-col gap-3 p-5 lg:flex-1 lg:justify-center lg:p-8">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-5 w-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex items-start gap-4 rounded-xl bg-bg-elev p-3 shadow-e1 sm:p-4"
            >
              <Skeleton className="aspect-video w-28 shrink-0 rounded-md sm:w-48" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </LoadingShell>
  );
}
