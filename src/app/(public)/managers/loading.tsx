import {
  CardGridSkeleton,
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading managers…">
      <PageHeaderSkeleton titleWidth="w-44" descriptionWidth="w-80" />
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-52"]} />
      <CardGridSkeleton count={12} />
    </LoadingShell>
  );
}
