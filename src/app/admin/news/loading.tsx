import { AdminListSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminListSkeleton
      label="Loading news…"
      columns={["w-32", "w-64", "w-24", "w-24", "w-20"]}
      controls={["sm:w-72", "sm:w-52"]}
      action={"sm:w-36"}
      rows={8}
    />
  );
}
