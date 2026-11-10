import {
  LoadingShell,
  PageHeaderSkeleton,
  StandingsBodySkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading standings…" className="gap-8">
      <PageHeaderSkeleton titleWidth="w-44" descriptionWidth="w-80" action="sm:w-56" />
      <StandingsBodySkeleton />
    </LoadingShell>
  );
}
