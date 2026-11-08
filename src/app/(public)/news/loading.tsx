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
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 rounded-xl bg-bg-elev p-5 shadow-e1">
          <Skeleton className="aspect-video w-full rounded-lg" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-5 w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1"
            >
              <Skeleton className="aspect-video w-full rounded-md" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-[27px] w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </LoadingShell>
  );
}
