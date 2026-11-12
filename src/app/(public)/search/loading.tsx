import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingShell,
  PageHeaderSkeleton,
  SectionHeadingSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    // `min-h-dvh` (website only), as on the page: the footer starts below the fold in every
    // state, so the results streaming in (or a short "type a name") never moves it.
    <LoadingShell container="data" label="Loading search…" className="web:min-h-dvh">
      <PageHeaderSkeleton titleWidth="w-36" descriptionWidth="w-72" />
      {/* The search box: full width up to max-w-2xl, h-11 (search-box.tsx). */}
      <Skeleton className="h-11 w-full max-w-2xl rounded-lg" />
      <div className="flex flex-col gap-8">
        {[0, 1].map((group) => (
          <section key={group} className="flex flex-col gap-3">
            <SectionHeadingSkeleton width="w-32" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-[66px] w-full rounded-xl" />
              ))}
            </div>
          </section>
        ))}
      </div>
    </LoadingShell>
  );
}
