import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./lib/env.mjs";
loadEnv();
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const SLUGS = ["astral-warriors","beast-era-fc","blaze-dominion-fc","the-hate-central-fc","the-destroyers-fc","dream-fail-team","invincible-gunners","mystic-spyder","nr-elite","scarlet-shield-xi","star-vipers-cf","wretchedly-terrible-fc"];
const { data: teams } = await db.from("teams").select("id, name, slug").in("slug", SLUGS);
const { data: players } = await db.from("players").select("id, name, position, jersey_no, team_id");
for (const slug of SLUGS) {
  const t = teams.find(x => x.slug === slug);
  const squad = players.filter(p => p.team_id === t.id).sort((a,b)=>({GK:0,DF:1,MF:2,FW:3}[a.position]-{GK:0,DF:1,MF:2,FW:3}[b.position]) || a.name.localeCompare(b.name));
  console.log(`\n## ${t.name} (${squad.length})`);
  console.log(squad.map(p => `${p.position} ${p.name}`).join(" | "));
}
process.exit(0);
