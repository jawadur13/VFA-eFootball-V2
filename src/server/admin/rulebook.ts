import "server-only";

import { authedClient } from "@/server/db";
import { publicClient } from "@/server/db";
import { isPublication, type RuleNode } from "@/lib/rulebook";

/**
 * Loading the rulebook.
 *
 * `rule_nodes` is the live draft, which only admins may read (D24); the public
 * sees the latest row in `rule_publications`, a serialised copy of the whole
 * tree. Publishing the document in one piece rather than per node is what keeps
 * numbering coherent — a half-published rulebook would have gaps.
 */

type Row = {
  id: string;
  parent_id: string | null;
  position: number;
  depth: number;
  style: RuleNode["style"];
  heading: string | null;
  body: string;
};

const COLUMNS = "id, parent_id, position, depth, style, heading, body";

export function toRuleNode(row: Row): RuleNode {
  return {
    id: row.id,
    parentId: row.parent_id,
    position: row.position,
    depth: row.depth,
    style: row.style,
    heading: row.heading,
    body: row.body,
  };
}

/** The live draft — admins only. */
export async function loadDraft(): Promise<RuleNode[]> {
  const supabase = await authedClient();
  const { data } = await supabase.from("rule_nodes").select(COLUMNS).order("position");
  return (data ?? []).map(toRuleNode);
}

export type Publication = {
  nodes: RuleNode[];
  publishedAt: string | null;
};

/** The latest publication, or an empty one when nothing has been published. */
export async function loadPublished(): Promise<Publication> {
  const supabase = publicClient();
  const { data } = await supabase
    .from("rule_publications")
    .select("content, published_at")
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data || !isPublication(data.content)) return { nodes: [], publishedAt: null };
  return { nodes: data.content.nodes, publishedAt: data.published_at };
}
