"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-danger/15 text-danger">
        <TriangleAlert className="size-6" />
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-title font-display text-fg">
          Something went wrong
        </h1>
        <p className="max-w-md text-fg-muted">
          Something went wrong on this page. Try again; if it keeps happening,
          tell the developer what you were doing.
        </p>
      </div>
      <Button onClick={() => unstable_retry()}>Try again</Button>
    </div>
  );
}
