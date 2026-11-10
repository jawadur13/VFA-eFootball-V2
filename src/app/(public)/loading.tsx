import {
  LoadingShell,
  PageHeaderSkeleton,
  TextCardSkeleton,
} from "@/components/skeletons";

/*
  The fallback for every route without a loading.tsx of its own. Those are the
  dashboard-width pages (home, /auction, /more, a player or a manager), so this
  is `dashboard`; the `data` pages that used to fall back here (competitions,
  the auction rules) have their own, so no skeleton is wider or narrower than
  the page that replaces it.
*/
export default function Loading() {
  return (
    <LoadingShell container="dashboard" label="Loading…">
      <PageHeaderSkeleton titleWidth="w-56" descriptionWidth="w-80" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextCardSkeleton />
        <TextCardSkeleton />
        <TextCardSkeleton />
        <TextCardSkeleton />
      </div>
    </LoadingShell>
  );
}
