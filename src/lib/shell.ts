/**
 * Which shell the site is running in: the installed app (a home-screen PWA)
 * or an ordinary browser tab. Spec §4.1.
 *
 * Decided before first paint by an inline script in the root layout
 * (`shellScriptSource()`), which writes `data-shell` on `<html>`. CSS reads it
 * through the `app:` / `web:` variants; the few components that need it in
 * JavaScript use `useShell()`.
 */
export type Shell = "app" | "web";

/** sessionStorage key for the `?shell=` preview override. */
export const SHELL_OVERRIDE_KEY = "vfa-shell";

/** Query parameter that sets the override: `?shell=app` or `?shell=web`. */
export const SHELL_PARAM = "shell";

/** The media query that is true inside an installed PWA. */
export const STANDALONE_QUERY = "(display-mode: standalone)";

function isShell(v: string | null): v is Shell {
  return v === "app" || v === "web";
}

/**
 * An override of "app" or "web" wins; anything else is ignored. Otherwise the
 * app is whatever the platform reports as standalone.
 */
export function detectShell(i: {
  iosStandalone: boolean;
  displayModeStandalone: boolean;
  override: string | null;
}): Shell {
  if (isShell(i.override)) return i.override;
  return i.iosStandalone || i.displayModeStandalone ? "app" : "web";
}

/**
 * The inline script's text. ES5, no imports: it runs while the HTML is still
 * being parsed, before any bundle. The same rule as `detectShell`, written out
 * because the script cannot import it.
 *
 * Storage gets its own try: Safari private mode and blocked site data throw on
 * access, and that must not stop the standalone check. The outer try means a
 * failure anywhere leaves the page as the website rather than breaking it.
 */
export function shellScriptSource(): string {
  const key = JSON.stringify(SHELL_OVERRIDE_KEY);
  const param = JSON.stringify(SHELL_PARAM);
  const query = JSON.stringify(STANDALONE_QUERY);
  return (
    "(function(){try{" +
    "var o=null,m=new RegExp('[?&]'+" + param + "+'=([^&#]*)').exec(location.search);" +
    // Raw comparison, no decodeURIComponent: only "app"/"web" are valid, and
    // a malformed escape (`%E0`) would throw and skip the standalone check.
    "if(m){o=m[1];if(o!=='app'&&o!=='web')o=null}" +
    "try{if(o)sessionStorage.setItem(" + key + ",o);else o=sessionStorage.getItem(" + key + ")}catch(e){}" +
    "var s=o==='app'||o==='web'?o:" +
    "(navigator.standalone===true||(typeof matchMedia==='function'&&matchMedia(" + query + ").matches))?'app':'web';" +
    "document.documentElement.dataset.shell=s" +
    "}catch(e){}})()"
  );
}
