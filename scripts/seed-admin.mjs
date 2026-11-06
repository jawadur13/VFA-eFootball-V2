/**
 * Seed the VFA owner account.
 *
 * Creates an auth user (email pre-confirmed) and a matching `profiles` row with
 * role = 'admin' and is_owner = true. Idempotent: re-running updates the user
 * and resets the password to ADMIN_PASSWORD.
 *
 * Usage: node scripts/seed-admin.mjs
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_EMAIL and
 * ADMIN_PASSWORD from .env.local (or the process environment). Credentials are
 * never hardcoded — see docs/audit/14-build-execution-plan.md.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_NAME = process.env.ADMIN_NAME || "VFA Admin";

const missing = [
  ["NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL],
  ["SUPABASE_SECRET_KEY", SECRET_KEY],
  ["ADMIN_EMAIL", ADMIN_EMAIL],
  ["ADMIN_PASSWORD", ADMIN_PASSWORD],
].filter(([, v]) => !v).map(([k]) => k);

if (missing.length > 0) {
  console.error(`Missing in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

if (ADMIN_PASSWORD.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email) {
  // Paginate through users to find an existing match (small user base).
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((u) => u.email === email);
    if (match) return match;
    if (data.users.length < 200) return null;
    page += 1;
  }
}

async function main() {
  let user = await findUserByEmail(ADMIN_EMAIL);

  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
    console.log("Created auth user:", user.id);
  } else {
    console.log("Auth user already exists:", user.id);
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      password: ADMIN_PASSWORD,
    });
    if (error) throw error;
    console.log("Password reset to ADMIN_PASSWORD.");
  }

  const { error: upsertErr } = await admin.from("profiles").upsert(
    {
      id: user.id,
      role: "admin",
      display_name: ADMIN_NAME,
      is_owner: true,
      is_super_admin: true,
    },
    { onConflict: "id" },
  );
  if (upsertErr) throw upsertErr;

  console.log(`Owner ready: ${ADMIN_EMAIL} (role=admin, is_owner=true)`);
}

main().catch((err) => {
  console.error("Seed failed:", err.message ?? err);
  process.exit(1);
});
