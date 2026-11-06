import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingShell,
  PageHeaderSkeleton,
  TabsSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading competition…">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-32" />
        <PageHeaderSkeleton titleWidth="w-72" description={false} />
      </div>
      <TabsSkeleton tabs={4} />
      <div className="flex flex-col gap-4 rounded-xl bg-bg-elev p-6 shadow-e1">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-32" />
      </div>
    </LoadingShell>
  );
}
