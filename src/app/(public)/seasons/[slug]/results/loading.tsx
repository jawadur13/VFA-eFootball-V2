import {
  LoadingShell,
  MatchesBodySkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading results…">
      <MatchesBodySkeleton />
    </LoadingShell>
  );
}
