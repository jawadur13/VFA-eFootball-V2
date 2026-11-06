import { AdminListSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminListSkeleton
      label="Loading competitions…"
      columns={["w-32", "w-48", "w-24", "w-16", "w-20"]}
      controls={null}
      action={null}
      rows={6}
    />
  );
}
