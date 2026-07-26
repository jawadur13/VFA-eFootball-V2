"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { slugify } from "@/lib/utils";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };
function fail(message: string): ActionResult {
  return { error: message };
}

type NewsStatus = "draft" | "published";

function parseStatus(formData: FormData): NewsStatus {
  return String(formData.get("status") ?? "draft") === "published"
    ? "published"
    : "draft";
}

/** Ensure the slug is unique, appending -2, -3, … when a collision exists. */
async function uniqueSlug(
  supabase: Awaited<ReturnType<typeof createClient>>,
  base: string,
  excludeId?: string,
): Promise<string> {
  const root = slugify(base) || "post";
  let candidate = root;
  let n = 1;
  for (;;) {
    let query = supabase.from("news").select("id").eq("slug", candidate);
    if (excludeId) query = query.neq("id", excludeId);
    const { data } = await query.maybeSingle();
    if (!data) return candidate;
    n += 1;
    candidate = `${root}-${n}`;
  }
}

export async function createNews(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const supabase = await createClient();

  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const coverUrl = String(formData.get("cover_url") ?? "").trim();
  const status = parseStatus(formData);

  if (!title) return fail("Title is required.");
  if (!body) return fail("Body is required.");

  const slug = await uniqueSlug(supabase, title);

  const { error } = await supabase.from("news").insert({
    title,
    slug,
    body,
    excerpt: excerpt || null,
    cover_url: coverUrl || null,
    author_id: admin.id,
    status,
    published_at: status === "published" ? new Date().toISOString() : null,
  });
  if (error) return fail(error.message);

  revalidatePath("/admin/news");
  revalidatePath("/news");
  revalidatePath("/");
  return ok;
}

export async function updateNews(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const coverUrl = String(formData.get("cover_url") ?? "").trim();
  const status = parseStatus(formData);
  const wasPublished = String(formData.get("was_published") ?? "") === "true";

  if (!id) return fail("Missing article id.");
  if (!title) return fail("Title is required.");
  if (!body) return fail("Body is required.");

  const slug = await uniqueSlug(supabase, title, id);

  // Stamp published_at the first time an article goes live; clear it if the
  // article is returned to draft.
  const publishedAt =
    status === "published"
      ? wasPublished
        ? undefined // keep the existing timestamp
        : new Date().toISOString()
      : null;

  const { error } = await supabase
    .from("news")
    .update({
      title,
      slug,
      body,
      excerpt: excerpt || null,
      cover_url: coverUrl || null,
      status,
      ...(publishedAt !== undefined ? { published_at: publishedAt } : {}),
    })
    .eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/admin/news");
  revalidatePath("/news");
  revalidatePath("/");
  return ok;
}

export async function deleteNews(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  if (!id) return fail("Missing article id.");

  const { error } = await supabase.from("news").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/admin/news");
  revalidatePath("/news");
  revalidatePath("/");
  return ok;
}
