import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading teams…" className="min-h-dvh">
      <PageHeaderSkeleton titleWidth="w-32" descriptionWidth="w-64" />
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-52", "sm:w-52"]} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 12 }).map((_, index) => (
          <Surface
            key={index}
            pad="none"
            className="flex min-h-44 flex-col items-center justify-center gap-2 p-4"
          >
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </Surface>
        ))}
      </div>
    </LoadingShell>
  );
}
