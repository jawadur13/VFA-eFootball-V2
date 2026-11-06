import {
  LoadingShell,
  MatchesBodySkeleton,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading fixtures…">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-96" />
      <MatchesBodySkeleton />
    </LoadingShell>
  );
}
