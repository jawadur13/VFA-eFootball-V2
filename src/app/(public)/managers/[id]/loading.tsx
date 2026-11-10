import { Skeleton } from "@/components/ui/skeleton";
import {
  EntityHeaderSkeleton,
  LoadingShell,
  TextCardSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="dashboard" className="min-h-dvh" label="Loading manager…">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div>
          <EntityHeaderSkeleton mediaSize="size-20 rounded-full" />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Skeleton className="h-16 w-full" />
          <TextCardSkeleton lines={3} />
          <TextCardSkeleton lines={2} />
        </div>
      </div>
    </LoadingShell>
  );
}
