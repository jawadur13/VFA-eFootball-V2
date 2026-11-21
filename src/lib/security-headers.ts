/**
 * Response headers for every route (SEC-8), built here so they can be tested.
 *
 * The CSP is sent REPORT-ONLY. It could not be checked in a browser when it was
 * written, and an enforcing policy that is wrong blanks the site, so for now
 * the browser only logs violations to the console. To enforce it: load the
 * public pages, /admin and /dashboard with the console open, fix anything the
 * log reports (Next inline scripts may need a nonce, see `proxy.ts` in the
 * Next docs), then change CSP_HEADER below to "Content-Security-Policy".
 * The other headers are enforced now.
 */
export const CSP_HEADER = "Content-Security-Policy-Report-Only";

export function buildCsp(supabaseUrl: string | undefined): string {
  const supabase = (supabaseUrl ?? "").replace(/\/+$/, "");
  const realtime = supabase.replace(/^https:/, "wss:");
  return [
    "default-src 'self'",
    `img-src 'self' data: blob: ${supabase}`.trim(),
    `connect-src 'self' ${supabase} ${realtime}`.trim(),
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    // The auction guide's demo video: a YouTube embed (no-cookie domain) or a file.
    "frame-src https://www.youtube-nocookie.com",
    `media-src 'self' ${supabase}`.trim(),
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function securityHeaders(supabaseUrl: string | undefined) {
  return [
    { key: CSP_HEADER, value: buildCsp(supabaseUrl) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}
