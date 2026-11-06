import {
  AdminListSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminListSkeleton
      label="Loading your squad…"
      columns={["w-10", "w-48", "w-24", "w-16", "w-16"]}
      controls={null}
      action="sm:w-36"
      rows={10}
    />
  );
}
