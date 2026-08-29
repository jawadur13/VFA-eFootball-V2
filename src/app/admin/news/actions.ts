"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { slugify } from "@/lib/utils";

type NewsStatus = "draft" | "published";

function parseStatus(formData: FormData): NewsStatus {
  return String(formData.get("status") ?? "draft") === "published"
    ? "published"
    : "draft";
}

function revalidateNews() {
  expire("news");
  revalidatePath("/admin/news");
  expire("news");
  revalidatePath("/news");
  expire("news");
  revalidatePath("/");
}

/** Append -2, -3 … until the slug is free. */
async function uniqueSlug(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  base: string,
  excludeId?: string,
): Promise<string> {
  const root = slugify(base) || "post";
  let candidate = root;
  let suffix = 1;

  for (;;) {
    let query = supabase.from("news").select("id").eq("slug", candidate);
    if (excludeId) query = query.neq("id", excludeId);
    const { data } = await query.maybeSingle();
    if (!data) return candidate;
    suffix += 1;
    candidate = `${root}-${suffix}`;
  }
}

export async function createNews(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("news.manage");
    const supabase = await authedClient();

    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    const excerpt = String(formData.get("excerpt") ?? "").trim();
    const coverUrl = String(formData.get("cover_url") ?? "").trim();
    const status = parseStatus(formData);

    if (!title) return fail("Title is required.");
    if (!body) return fail("Body is required.");

    const { data, error } = await supabase
      .from("news")
      .insert({
        title,
        slug: await uniqueSlug(supabase, title),
        body,
        excerpt: excerpt || null,
        cover_url: coverUrl || null,
        author_id: actor.id,
        status,
        published_at: status === "published" ? new Date().toISOString() : null,
      })
      .select("id")
      .single();
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: status === "published" ? "news.publish" : "news.draft",
      entity: "news",
      entityId: data.id,
      after: { title, status },
    });
    revalidateNews();
    return ok;
  });
}

export async function updateNews(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("news.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    const excerpt = String(formData.get("excerpt") ?? "").trim();
    const coverUrl = String(formData.get("cover_url") ?? "").trim();
    const status = parseStatus(formData);

    if (!id) return fail("Missing article id.");
    if (!title) return fail("Title is required.");
    if (!body) return fail("Body is required.");

    const { data: before } = await supabase
      .from("news")
      .select("title, status, published_at")
      .eq("id", id)
      .maybeSingle();

    // A date, once set, belongs to the article. It survives an edit, and it
    // survives being taken back to draft and published again — which the old
    // rule did not: dropping to draft wrote null, and the next publish stamped
    // today, so a back-dated archive piece lost its date to a round trip
    // through the dialog. Only an article that has never had a date gets one,
    // and only when it is published. A draft keeps its date harmlessly; the
    // public queries filter on status, not on this.
    const publishedAt =
      before?.published_at ??
      (status === "published" ? new Date().toISOString() : null);

    const { error } = await supabase
      .from("news")
      .update({
        title,
        slug: await uniqueSlug(supabase, title, id),
        body,
        excerpt: excerpt || null,
        cover_url: coverUrl || null,
        status,
        published_at: publishedAt,
      })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "news.update",
      entity: "news",
      entityId: id,
      before,
      after: { title, status },
    });
    revalidateNews();
    return ok;
  });
}

export async function deleteNews(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("news.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing article id.");

    const { data: before } = await supabase
      .from("news")
      .select("title")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("news").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "news.delete",
      entity: "news",
      entityId: id,
      before,
    });
    revalidateNews();
    return ok;
  });
}
