/**
 * Rulebook draft/publish verification against the real project.
 *
 * The promise the rulebook makes is D24: an admin can restructure the rules
 * mid-season and **nobody sees it until they publish**. That is a claim about
 * two pages disagreeing with each other, which no unit test can make — so this
 * edits the draft, checks /rules has not moved, publishes, and checks it has.
 *
 *   node scripts/rulebook-check.mjs
 *
 * Adds one throwaway rule point and removes it, along with the publication it
 * made. Needs ADMIN_EMAIL / ADMIN_PASSWORD and a running dev server.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { cleanupOnSignal } from "./lib/cleanup.mjs";
import { BASE, assertOurApp } from "./lib/base-url.mjs";
import { signInCookie } from "./lib/session.mjs";

loadEnv();
assertSafeTarget();
const {
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
} = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
);

const service = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});


let passed = 0;
const failures = [];

function check(name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const get = async (path, cookie) => {
  await assertOurApp();
  const response = await fetch(`${BASE}${path}`, {
    headers: cookie ? { cookie } : {},
    cache: "no-store",
  });
  return { status: response.status, body: await response.text() };
};

/** Serialise the draft exactly the way the publish action does. */
async function publishCurrentDraft() {
  const { data } = await service
    .from("rule_nodes")
    .select("id, parent_id, position, depth, style, heading, body");
  const nodes = (data ?? []).map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    position: row.position,
    depth: row.depth,
    style: row.style,
    heading: row.heading,
    body: row.body,
  }));
  const { data: created, error } = await service
    .from("rule_publications")
    .insert({ content: { version: 1, nodes } })
    .select("id")
    .single();
  if (error) throw error;
  return created.id;
}

async function main() {
  const cookie = await signInCookie({
    url: NEXT_PUBLIC_SUPABASE_URL,
    key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  if (!cookie) throw new Error("could not sign the owner in");

  const marker = `Rulebook check ${Date.now().toString(36)}`;
  const created = { nodeId: null, publicationIds: [], moveIds: [] };

  // The same cleanup runs on the way out and if the run is interrupted.
  const tidy = async () => {
    if (created.nodeId) await service.from("rule_nodes").delete().eq("id", created.nodeId);
    // Children first would be tidier, but the cascade handles the subtree.
    for (const id of created.moveIds) await service.from("rule_nodes").delete().eq("id", id);
    for (const id of created.publicationIds) {
      await service.from("rule_publications").delete().eq("id", id);
    }
  };
  cleanupOnSignal(tidy);
  try {
    console.log("\nThe published rulebook is what readers get");

    const before = await get("/rules");
    // Content-independent on purpose: the rulebook is the league own document
    // and its wording changes. What must hold is that a publication renders
    // with numbered top-level sections.
    check(
      "/rules renders the published rulebook",
      before.status === 200 && /id="\d+"/.test(before.body),
      `status ${before.status}`,
    );
    check(
      "it offers a table of contents",
      before.body.includes("Contents"),
      "no contents block",
    );
    const deepAnchors = before.body.match(/id="\d+-\d+-\d+"/g) ?? [];
    check(
      "rule points carry derived deep-link anchors",
      deepAnchors.length > 0,
      "no three-level anchor on the page",
    );
    check(
      "no raw markdown leaks into the page",
      !/\*\*[^*\n]+\*\*/.test(before.body),
      "asterisks reached the reader",
    );

    // --- moving a point, the way a drag does ------------------------------
    // planMove is unit-tested, but only the database can say whether the rows
    // it produces are acceptable: rule_nodes_depth_guard fires on a parent_id
    // change and insists depth = parent.depth + 1, so a move that got the
    // arithmetic or the write order wrong is rejected here and nowhere else.
    console.log("\nA move writes rows the depth guard accepts");

    const { count: roots } = await service
      .from("rule_nodes")
      .select("id", { count: "exact", head: true })
      .is("parent_id", null);

    const { data: host, error: hostErr } = await service
      .from("rule_nodes")
      .insert({
        parent_id: null,
        position: roots ?? 0,
        depth: 0,
        style: "numbered",
        heading: `${marker} host`,
      })
      .select("id")
      .single();
    if (hostErr) throw hostErr;
    created.moveIds.push(host.id);

    const { data: mover, error: moverErr } = await service
      .from("rule_nodes")
      .insert({
        parent_id: null,
        position: (roots ?? 0) + 1,
        depth: 0,
        style: "numbered",
        heading: `${marker} mover`,
      })
      .select("id")
      .single();
    if (moverErr) throw moverErr;
    created.moveIds.push(mover.id);

    const { data: child, error: childErr } = await service
      .from("rule_nodes")
      .insert({
        parent_id: mover.id,
        position: 0,
        depth: 1,
        style: "numbered",
        heading: `${marker} child`,
      })
      .select("id")
      .single();
    if (childErr) throw childErr;
    created.moveIds.push(child.id);

    // Exactly what moveRuleTo writes: the node re-parented with its new depth,
    // then the subtree shifted down a level.
    const { error: reparentErr } = await service
      .from("rule_nodes")
      .update({ parent_id: host.id, depth: 1, position: 0 })
      .eq("id", mover.id);
    check("the moved point is re-parented", !reparentErr, reparentErr?.message);

    const { error: shiftErr } = await service
      .from("rule_nodes")
      .update({ depth: 2 })
      .eq("id", child.id);
    check("its subtree shifts down a level", !shiftErr, shiftErr?.message);

    const { data: after } = await service
      .from("rule_nodes")
      .select("id, parent_id, depth")
      .in("id", [mover.id, child.id]);
    const movedRow = after?.find((r) => r.id === mover.id);
    const childRow = after?.find((r) => r.id === child.id);
    check(
      "the tree is consistent afterwards",
      movedRow?.parent_id === host.id &&
        movedRow?.depth === 1 &&
        childRow?.parent_id === mover.id &&
        childRow?.depth === 2,
      JSON.stringify(after),
    );

    // The guard does not reject a wrong depth — it overwrites it with
    // parent.depth + 1. Worth pinning down, because it means a re-parenting
    // write can never store an inconsistent depth even if the caller asks for
    // one, while a depth-only write (a descendant) is NOT corrected and has to
    // be right on its own. That asymmetry is exactly why planMove computes the
    // whole subtree rather than leaving it to the database.
    await service
      .from("rule_nodes")
      .update({ parent_id: host.id, depth: 3 })
      .eq("id", mover.id);
    const { data: corrected } = await service
      .from("rule_nodes")
      .select("depth")
      .eq("id", mover.id)
      .single();
    check(
      "a re-parenting write cannot store a wrong depth",
      corrected?.depth === 1,
      `stored depth ${corrected?.depth}`,
    );

    await service.from("rule_nodes").update({ depth: 3 }).eq("id", child.id);
    const { data: uncorrected } = await service
      .from("rule_nodes")
      .select("depth")
      .eq("id", child.id)
      .single();
    check(
      "a depth-only write is taken at its word, so the planner must be right",
      uncorrected?.depth === 3,
      `stored depth ${uncorrected?.depth}`,
    );

    console.log("\nA draft edit stays invisible until it is published");

    const { count } = await service
      .from("rule_nodes")
      .select("id", { count: "exact", head: true })
      .is("parent_id", null);

    const { data: node, error } = await service
      .from("rule_nodes")
      .insert({
        parent_id: null,
        position: count ?? 0,
        depth: 0,
        style: "numbered",
        heading: marker,
        body: "Added by rulebook-check with **bold text** and a [club link](/teams).",
      })
      .select("id")
      .single();
    if (error) throw error;
    created.nodeId = node.id;

    const publicView = await get("/rules");
    check(
      "the new point is NOT on /rules",
      !publicView.body.includes(marker),
      "an unpublished edit was visible to the public",
    );

    const adminView = await get("/admin/rules", cookie);
    check(
      "the new point IS in the admin draft",
      adminView.status === 200 && adminView.body.includes(marker),
      `status ${adminView.status}`,
    );
    check(
      "the header says there are unpublished changes",
      adminView.body.includes("unpublished change"),
      "no draft badge",
    );

    console.log("\nPublishing makes it live");

    created.publicationIds.push(await publishCurrentDraft());

    const afterPublish = await get("/rules");
    check(
      "the new point is on /rules once published",
      afterPublish.body.includes(marker),
      "publish did not reach the public page",
    );
    check(
      "bold is rendered rather than printed",
      afterPublish.body.includes("bold text") &&
        !afterPublish.body.includes("**bold text**"),
      "the asterisks survived to the page",
    );
    check(
      "a link becomes a link",
      afterPublish.body.includes("club link") &&
        !afterPublish.body.includes("[club link](/teams)"),
      "the markdown link was printed literally",
    );

    const cleanAdmin = await get("/admin/rules", cookie);
    check(
      "the draft badge clears once published",
      !cleanAdmin.body.includes("unpublished change"),
      "still reporting changes after a publish",
    );
  } finally {
    await tidy();
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    for (const failure of failures) console.log(`  - ${failure}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
