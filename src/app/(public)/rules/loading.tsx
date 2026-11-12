import { Skeleton } from "@/components/ui/skeleton";
import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
  TextCardSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="reading" label="Loading the rulebook…" className="gap-8 web:min-h-dvh">
      <PageHeaderSkeleton titleWidth="w-72" descriptionWidth="w-full max-w-2xl" />
      <FilterBarSkeleton controls={["sm:w-96"]} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col gap-1 rounded-xl bg-bg-elev p-4 shadow-e1"
          >
            <Skeleton className="h-[27px] w-16" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <Skeleton className="h-11 w-full rounded-xl lg:hidden" />
        <div className="hidden flex-col gap-3 lg:flex lg:w-56 lg:shrink-0">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="h-4 w-full" />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <TextCardSkeleton key={index} lines={4} />
          ))}
        </div>
      </div>
    </LoadingShell>
  );
}
