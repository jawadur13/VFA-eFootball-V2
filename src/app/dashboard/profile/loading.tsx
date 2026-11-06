import { Skeleton } from "@/components/ui/skeleton";
import { LoadingShell } from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading…">
      <Skeleton className="h-8 w-48" />
      <div className="flex flex-col gap-4 rounded-xl bg-bg-elev p-6 shadow-e1">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-32" />
      </div>
    </LoadingShell>
  );
}
