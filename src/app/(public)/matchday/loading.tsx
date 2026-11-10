import {
  LoadingShell,
  MatchesBodySkeleton,
  PageHeaderSkeleton,
  StatTilesSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="dashboard" label="Loading matchday…">
      <PageHeaderSkeleton titleWidth="w-44" descriptionWidth="w-64" action="w-40" />
      <StatTilesSkeleton count={4} className="grid grid-cols-2 gap-2 sm:grid-cols-4" />
      <MatchesBodySkeleton />
    </LoadingShell>
  );
}
