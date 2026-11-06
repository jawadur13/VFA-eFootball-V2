import { AdminListSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminListSkeleton
      label="Loading matches…"
      columns={["w-24", "w-48", "w-20", "w-24", "w-20", "w-16"]}
      controls={["sm:w-52", "sm:w-52", "sm:w-44", "sm:w-44"]}
      action={null}
      rows={8}
    />
  );
}
