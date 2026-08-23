"use server";

import { requireAdmin } from "@/server/auth";
import { authedClient } from "@/server/db";
import { buildRulebook, flattenRulebook, ruleLabel } from "@/lib/rulebook";
import type { RuleNode } from "@/lib/rulebook";

/**
 * The link picker's search (spec 08 §4).
 *
 * Answers "which page did I mean?" across everything worth linking to, so an
 * admin writing news or a rule never has to know a URL. Rule points are
 * included by their derived number, which is the whole point of numbering them.
 */

export type LinkSuggestion = {
  label: string;
  href: string;
  kind: "Club" | "Player" | "Manager" | "Competition" | "News" | "Rule";
};

export async function searchInternalPages(query: string): Promise<LinkSuggestion[]> {
  await requireAdmin();
  const term = query.trim();
  if (term.length < 2) return [];

  const supabase = await authedClient();
  const like = `%${term}%`;
  const out: LinkSuggestion[] = [];

  const [teams, players, managers, competitions, news, rules] = await Promise.all([
    supabase.from("teams").select("name, slug").ilike("name", like).limit(5),
    supabase.from("players").select("id, name").ilike("name", like).limit(5),
    supabase.from("managers").select("id, name").ilike("name", like).limit(5),
    supabase.from("competitions").select("name, slug").ilike("name", like).limit(5),
    supabase
      .from("news")
      .select("title, slug")
      .eq("status", "published")
      .ilike("title", like)
      .limit(5),
    supabase
      .from("rule_nodes")
      .select("id, parent_id, position, depth, style, heading, body"),
  ]);

  for (const team of teams.data ?? [])
    out.push({ label: team.name, href: `/teams/${team.slug}`, kind: "Club" });
  for (const player of players.data ?? [])
    out.push({ label: player.name, href: `/players/${player.id}`, kind: "Player" });
  for (const manager of managers.data ?? [])
    out.push({ label: manager.name, href: `/managers/${manager.id}`, kind: "Manager" });
  for (const competition of competitions.data ?? [])
    out.push({
      label: competition.name,
      href: `/competitions/${competition.slug}`,
      kind: "Competition",
    });
  for (const article of news.data ?? [])
    out.push({ label: article.title, href: `/news/${article.slug}`, kind: "News" });

  // Rule anchors are derived, so the whole tree is numbered before matching —
  // which also means an admin can search for "3.2" and find it.
  const nodes: RuleNode[] = (rules.data ?? []).map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    position: row.position,
    depth: row.depth,
    style: row.style,
    heading: row.heading,
    body: row.body,
  }));
  const lower = term.toLowerCase();
  for (const rule of flattenRulebook(buildRulebook(nodes))) {
    const label = ruleLabel(rule);
    const numbered = rule.number ? `${rule.number} ${label}` : label;
    if (!numbered.toLowerCase().includes(lower)) continue;
    out.push({ label: numbered, href: `/rules#${rule.anchor}`, kind: "Rule" });
    if (out.filter((s) => s.kind === "Rule").length >= 5) break;
  }

  return out;
}
