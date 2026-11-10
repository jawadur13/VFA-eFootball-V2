import {
  LoadingShell,
  MatchesBodySkeleton,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading fixtures…">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-96" />
      <MatchesBodySkeleton />
    </LoadingShell>
  );
}
