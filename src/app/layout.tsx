import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const siteName = "Virtual Football Association";
const description =
  "The official platform of the Virtual Football Association: tournaments, leagues, fixtures, standings, and stats.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  // Declared here rather than as an app/icon file so a route can replace it —
  // a club page shows that club's crest in the tab.
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
  title: "VFA — Virtual Football Association",
  description,
  applicationName: siteName,
  openGraph: {
    type: "website",
    siteName,
    title: "VFA — Virtual Football Association",
    description,
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "VFA — Virtual Football Association",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${sora.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-bg text-fg-body">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
