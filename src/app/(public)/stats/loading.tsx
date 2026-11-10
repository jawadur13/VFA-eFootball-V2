import {
  LoadingShell,
  PageHeaderSkeleton,
  StatsBodySkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading statistics…">
      <PageHeaderSkeleton titleWidth="w-48" descriptionWidth="w-full max-w-2xl" action="sm:w-56" />
      <StatsBodySkeleton />
    </LoadingShell>
  );
}
