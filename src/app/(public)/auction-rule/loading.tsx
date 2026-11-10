import {
  LoadingShell,
  PageHeaderSkeleton,
  TextCardSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading the auction rules…">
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
