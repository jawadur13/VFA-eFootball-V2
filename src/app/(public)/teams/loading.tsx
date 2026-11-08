import {
  CardGridSkeleton,
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading teams…">
      <PageHeaderSkeleton titleWidth="w-32" descriptionWidth="w-64" />
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-52", "sm:w-52"]} />
      <CardGridSkeleton count={12} />
    </LoadingShell>
  );
}
