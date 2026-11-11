import {
  LoadingShell,
  StandingsBodySkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading standings…" className="gap-8 web:min-h-dvh">
      <StandingsBodySkeleton />
    </LoadingShell>
  );
}
