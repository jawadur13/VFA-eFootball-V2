import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <PageContainer kind="data" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <p className="font-display text-6xl font-bold text-fg-subtle">404</p>
      <div className="flex flex-col gap-1">
        <h1 className="text-title font-display text-fg">
          Page not found
        </h1>
        <p className="max-w-md text-fg-muted">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Back to home</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/competitions">Browse competitions</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
