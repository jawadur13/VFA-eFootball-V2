import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Tr } from "@/components/public/tr";
import { MoreScreen } from "@/components/app-shell/more-screen";

/*
  The app's More tab: the footer's links, as a list. In a browser it still
  renders as a plain page (there is no server-side shell check to redirect
  on). It repeats links the site already has, so it is not worth indexing and
  is left out of the sitemap.
*/
export const metadata: Metadata = {
  title: "More",
  description: "Every page of the Virtual Football Alliance in one list.",
  robots: { index: false, follow: true },
};

export default function MorePage() {
  return (
    <PageContainer kind="dashboard">
      <div className="flex flex-col gap-6">
        <div className="mx-auto w-full max-w-2xl">
          <PageHeader title={<Tr en="More" />} />
        </div>
        <MoreScreen />
      </div>
    </PageContainer>
  );
}
