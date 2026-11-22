import { themeScriptSource } from "@/lib/theme";

/**
 * Before the first paint: a device that chose Light gets `data-theme="light"`
 * on <html>, so the page never flashes dark first (src/lib/theme.ts). Without
 * a saved choice it does nothing, and the page is dark as it always was.
 */
export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: themeScriptSource() }} />;
}
