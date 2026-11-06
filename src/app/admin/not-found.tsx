import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: { absolute: "Not found — VFA Admin" } };

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <p className="font-display text-6xl font-bold text-fg-subtle">404</p>
      <div className="flex flex-col gap-1">
        <h1 className="text-title font-display text-fg">Not found</h1>
        <p className="max-w-md text-fg-muted">
          That admin page or record doesn&apos;t exist. It may have been
          deleted, or the link may be old.
        </p>
      </div>
      <Button asChild>
        <Link href="/admin">Back to the admin home</Link>
      </Button>
    </div>
  );
}
