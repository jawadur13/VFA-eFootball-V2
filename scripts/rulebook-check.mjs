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
import { loadEnv, requireEnv } from "./lib/env.mjs";
import { signInCookie } from "./lib/session.mjs";

loadEnv();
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

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";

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
  const created = { nodeId: null, publicationIds: [] };

  try {
    console.log("\nThe published rulebook is what readers get");

    const before = await get("/rules");
    check(
      "/rules renders the published rulebook",
      before.status === 200 && before.body.includes("Season structure"),
      `status ${before.status}`,
    );
    check(
      "it offers a table of contents",
      before.body.includes("Contents"),
      "no contents block",
    );
    check(
      "rule points carry their derived anchors",
      before.body.includes('id="1-2-1"'),
      "no deep-link target found",
    );
    check(
      "inline marks are rendered, not shown as asterisks",
      before.body.includes("<strong") && !before.body.includes("**Premier League**"),
      "markdown leaked through",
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
        body: "Temporary point added by rulebook-check.",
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

    const cleanAdmin = await get("/admin/rules", cookie);
    check(
      "the draft badge clears once published",
      !cleanAdmin.body.includes("unpublished change"),
      "still reporting changes after a publish",
    );
  } finally {
    if (created.nodeId) await service.from("rule_nodes").delete().eq("id", created.nodeId);
    for (const id of created.publicationIds) {
      await service.from("rule_publications").delete().eq("id", id);
    }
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
