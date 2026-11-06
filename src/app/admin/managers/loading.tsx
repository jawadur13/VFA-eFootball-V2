import { AdminListSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminListSkeleton
      label="Loading managers…"
      columns={["w-32", "w-48", "w-24", "w-16", "w-20"]}
      controls={["sm:w-72", "sm:w-52"]}
      action={"sm:w-36"}
      rows={8}
    />
  );
}
