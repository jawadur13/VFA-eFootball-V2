/**
 * The routes the responsive sweeps visit.
 *
 * Static routes are listed; dynamic ones (a team, a player, an article...) are
 * found the way a visitor would find them: by reading the first matching link
 * off the list page. That needs no database access and follows whatever the
 * site actually links to.
 */

export const PUBLIC_ROUTES = [
  "/",
  "/news",
  "/competitions",
  "/matchday",
  "/fixtures",
  "/schedule",
  "/results",
  "/standings",
  "/teams",
  "/players",
  "/managers",
  "/stats",
  "/honours",
  "/records",
  "/seasons",
  "/rules",
  "/login",
  "/search?q=man",
];

export const ADMIN_ROUTES = [
  "/admin",
  "/admin/teams",
  "/admin/players",
  "/admin/managers",
  "/admin/competitions",
  "/admin/matches",
  "/admin/gameweeks",
  "/admin/stats",
  "/admin/standings",
  "/admin/news",
  "/admin/seasons",
  "/admin/admins",
  "/admin/chat",
  "/admin/audit",
  "/admin/awards",
  "/admin/rules",
  "/dashboard",
  "/dashboard/profile",
  "/dashboard/squad",
  "/dashboard/team",
];

async function html(base, path, cookie) {
  try {
    const response = await fetch(`${base}${path}`, {
      headers: cookie ? { cookie } : {},
      cache: "no-store",
    });
    return response.status === 200 ? await response.text() : "";
  } catch {
    return "";
  }
}

/** The first `href` on `listPath` that matches `pattern` (one capture group = the path). */
async function firstLink(base, listPath, pattern, cookie) {
  const body = await html(base, listPath, cookie);
  const match = new RegExp(`href="(${pattern})"`).exec(body);
  return match ? match[1] : null;
}

/** Public detail routes, found from the list pages. Missing ones are skipped. */
export async function discoverPublic(base) {
  const found = [];
  const add = (path, kind) => {
    if (!path) console.log(`  no ${kind} route found (no matching link on its list page)`);
    else if (!found.includes(path)) found.push(path);
  };
  const seg = "[^/\"?#]+";

  add(await firstLink(base, "/teams", `/teams/${seg}`), "team");
  add(await firstLink(base, "/players", `/players/${seg}`), "player");
  add(await firstLink(base, "/managers", `/managers/${seg}`), "manager");
  add(await firstLink(base, "/results", `/matches/${seg}`), "match");
  add(await firstLink(base, "/news", `/news/${seg}`), "article");
  add(await firstLink(base, "/competitions", `/competitions/${seg}`), "competition");

  const season = await firstLink(base, "/seasons", `/seasons/${seg}`);
  add(season, "season");
  if (season) {
    add(`${season}/standings`);
    add(`${season}/stats`);
    add(`${season}/results`);
    add(`${season}/competitions`);
    add(await firstLink(base, `${season}/competitions`, `${season}/competitions/${seg}`), "season competition");
  }
  return found;
}

/** Admin detail routes; only call with a signed-in cookie. */
export async function discoverAdmin(base, cookie) {
  const found = [];
  const add = (path) => path && !found.includes(path) && found.push(path);
  const seg = "[^/\"?#]+";
  add(await firstLink(base, "/admin/competitions", `/admin/competitions/${seg}`, cookie));
  add(await firstLink(base, "/admin/matches", `/admin/matches/${seg}`, cookie));
  const team = await firstLink(base, "/admin/teams", `/admin/teams/${seg}(?:/squad)?`, cookie);
  if (team) add(team.endsWith("/squad") ? team : `${team}/squad`);
  return found;
}
