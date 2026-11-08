import { shellScriptSource } from "@/lib/shell";

/**
 * Sets `data-shell="app" | "web"` on `<html>` before first paint (spec §4.1).
 * A `?shell=` override takes effect on a full page load only, not on client navigation.
 *
 * A raw inline `<script>` in the root layout's `<head>`, not `next/script`:
 * the browser runs it synchronously while parsing, so the first frame already
 * has the right shell — the pattern in Next's "Preventing flash before
 * hydration" guide. The root layout never re-renders on client navigation, so
 * it runs exactly once per page load. The CSP allows inline scripts
 * (security-headers.ts); a nonce would be needed if that changes.
 *
 * `<html>` carries `suppressHydrationWarning` because this attribute is not in
 * the server HTML.
 */
export function ShellScript() {
  return <script dangerouslySetInnerHTML={{ __html: shellScriptSource() }} />;
}
