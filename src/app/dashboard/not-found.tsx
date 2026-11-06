import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: { absolute: "Not found — VFA Manager" } };

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <p className="font-display text-6xl font-bold text-fg-subtle">404</p>
      <div className="flex flex-col gap-1">
        <h1 className="text-title font-display text-fg">Not found</h1>
        <p className="max-w-md text-fg-muted">
          That dashboard page doesn&apos;t exist or may have moved.
        </p>
      </div>
      <Button asChild>
        <Link href="/dashboard">Back to your dashboard</Link>
      </Button>
    </div>
  );
}
