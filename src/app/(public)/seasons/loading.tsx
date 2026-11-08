import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingShell,
  PageHeaderSkeleton,
  SectionHeadingSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading seasons…" className="gap-8">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-full max-w-2xl" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="flex items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1"
          >
            <Skeleton className="size-5 shrink-0" />
            <div className="flex flex-1 flex-col gap-1">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-48 max-w-full" />
            </div>
          </div>
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <SectionHeadingSkeleton width="w-40" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-[86px] w-full rounded-xl" />
          ))}
        </div>
      </section>
    </LoadingShell>
  );
}
