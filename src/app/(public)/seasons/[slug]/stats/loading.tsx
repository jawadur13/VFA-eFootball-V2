import {
  LoadingShell,
  StatsBodySkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading statistics…">
      <StatsBodySkeleton />
    </LoadingShell>
  );
}
