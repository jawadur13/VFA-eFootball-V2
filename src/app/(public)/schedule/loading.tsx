import {
  FilterBarSkeleton,
  LoadingShell,
  MatchListSkeleton,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading the calendar…">
      <PageHeaderSkeleton titleWidth="w-44" descriptionWidth="w-full max-w-2xl" />
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-52"]} />
      <MatchListSkeleton sections={3} perSection={2} />
    </LoadingShell>
  );
}
