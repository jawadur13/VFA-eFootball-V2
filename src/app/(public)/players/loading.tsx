import {
  CardGridSkeleton,
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading players…">
      <PageHeaderSkeleton titleWidth="w-36" descriptionWidth="w-80" />
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-56", "sm:w-44", "sm:w-52"]} />
      <CardGridSkeleton count={12} />
    </LoadingShell>
  );
}
