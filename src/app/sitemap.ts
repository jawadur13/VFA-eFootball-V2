import type { MetadataRoute } from "next";
import { createClient } from "@/utils/supabase/server";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();

  const [competitions, teams, news] = await Promise.all([
    supabase.from("competitions").select("slug"),
    supabase.from("teams").select("slug"),
    supabase
      .from("news")
      .select("slug, published_at")
      .eq("status", "published"),
  ]);

  const now = new Date();

  // Static public routes.
  const staticPaths: {
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }[] = [
    { path: "", changeFrequency: "daily", priority: 1 },
    { path: "news", changeFrequency: "daily", priority: 0.8 },
    { path: "competitions", changeFrequency: "weekly", priority: 0.9 },
    { path: "fixtures", changeFrequency: "daily", priority: 0.8 },
    { path: "results", changeFrequency: "daily", priority: 0.8 },
    { path: "schedule", changeFrequency: "weekly", priority: 0.6 },
    { path: "standings", changeFrequency: "daily", priority: 0.8 },
    { path: "teams", changeFrequency: "weekly", priority: 0.7 },
    { path: "stats", changeFrequency: "daily", priority: 0.7 },
    { path: "rules", changeFrequency: "monthly", priority: 0.4 },
  ];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((s) => ({
    url: `${siteUrl}/${s.path}`,
    lastModified: now,
    changeFrequency: s.changeFrequency,
    priority: s.priority,
  }));

  const competitionEntries: MetadataRoute.Sitemap = (
    competitions.data ?? []
  ).map((c) => ({
    url: `${siteUrl}/competitions/${c.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const teamEntries: MetadataRoute.Sitemap = (teams.data ?? []).map((t) => ({
    url: `${siteUrl}/teams/${t.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const newsEntries: MetadataRoute.Sitemap = (news.data ?? []).map((n) => ({
    url: `${siteUrl}/news/${n.slug}`,
    lastModified: n.published_at ? new Date(n.published_at) : now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [
    ...staticEntries,
    ...competitionEntries,
    ...teamEntries,
    ...newsEntries,
  ];
}
