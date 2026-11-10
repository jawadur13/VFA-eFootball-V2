import { Skeleton } from "@/components/ui/skeleton";
import { LoadingShell } from "@/components/skeletons";

/** An article is a reading page (720px); its skeleton must not borrow the list's 1280px. */
export default function Loading() {
  return (
    <LoadingShell container="reading" label="Loading article…" className="gap-6">
      <Skeleton className="h-5 w-48" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-full sm:h-11" />
        <Skeleton className="h-8 w-2/3 sm:h-11" />
        <Skeleton className="h-5 w-40" />
      </div>
      <Skeleton className="aspect-video w-full rounded-xl" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className={index % 3 === 2 ? "h-5 w-2/3" : "h-5 w-full"} />
        ))}
      </div>
    </LoadingShell>
  );
}
