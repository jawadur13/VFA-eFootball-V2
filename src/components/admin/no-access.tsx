import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CAPABILITY_LABELS, type AdminCapability } from "@/server/auth";

/**
 * Shown when an admin opens a section they were not given.
 *
 * Not an error — being refused is a normal, expected outcome of a permission
 * system, and it should read that way rather than as "something went wrong".
 */
export function NoAccess({ capability }: { capability: AdminCapability }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-bg-hover text-fg-muted">
        <Lock className="size-6" />
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold text-fg">
          You do not have access to this section
        </h1>
        <p className="max-w-md text-fg-muted">
          It needs the{" "}
          <span className="font-medium text-fg-body">
            {CAPABILITY_LABELS[capability].toLowerCase()}
          </span>{" "}
          permission. Ask the VFA owner if you should have it.
        </p>
      </div>
      <Button asChild variant="secondary">
        <Link href="/admin">Back to overview</Link>
      </Button>
    </div>
  );
}
