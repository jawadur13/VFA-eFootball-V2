/*
  Where the offline notice floats on the dashboard and admin screens.

  The notice is mounted once in the root layout, outside these layouts, so it
  reads `--offline-top` from <html>; a variable set on a layout's own <div>
  would never reach it. These rules set it on <html> while a console header
  (marked `data-console-header`) is on the page, and only then — a public page
  reached by a client-side navigation goes back to its own value.

  Written into the layout rather than globals.css so the two consoles carry
  their own geometry. dangerouslySetInnerHTML because React escapes the
  quotes in a text child, and <style> does not decode entities.

  - Dashboard header: 3.5rem and its 1px border (3rem on a short screen, in
    the website only — in the app its header is hidden and the app bar keeps
    its height).
  - Admin header: 3.5rem below lg; from lg there is no header, only the
    sidebar, so the notice sits near the top.
  The notice adds the top safe-area inset itself.
*/
const CSS = `
html:has([data-console-header]) { --offline-top: calc(3.5rem + 1px); }
@media (max-height: 500px) {
  html:not([data-shell="app"]):has([data-console-header="dashboard"]) { --offline-top: calc(3rem + 1px); }
}
@media (min-width: 64rem) {
  html:has([data-console-header="admin"]) { --offline-top: 0.75rem; }
}
`;

export function ConsoleOfflineTop() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}
