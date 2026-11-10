import {
  LoadingShell,
  MatchesBodySkeleton,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading results…">
      <PageHeaderSkeleton titleWidth="w-40" descriptionWidth="w-72" action="sm:w-56" />
      <MatchesBodySkeleton lead />
    </LoadingShell>
  );
}
