/**
 * Build the auth cookie the way @supabase/ssr writes it, so a script can render
 * a signed-in page over plain fetch.
 *
 * The session travels as JSON, base64url-encoded behind a `base64-` prefix,
 * split into numbered chunks once the encoded value passes 3180 characters.
 */
import { createClient } from "@supabase/supabase-js";

export function sessionCookie(supabaseUrl, session) {
  const ref = new URL(supabaseUrl).hostname.split(".")[0];
  const key = `sb-${ref}-auth-token`;

  const value =
    "base64-" +
    Buffer.from(JSON.stringify(session), "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

  if (encodeURIComponent(value).length <= 3180)
    return `${key}=${encodeURIComponent(value)}`;

  const chunks = [];
  let rest = value;
  while (rest.length > 0) {
    let size = rest.length;
    while (encodeURIComponent(rest.slice(0, size)).length > 3180) size -= 32;
    chunks.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  return chunks
    .map((chunk, index) => `${key}.${index}=${encodeURIComponent(chunk)}`)
    .join("; ");
}

/** Sign in and return the cookie header, or null when credentials are missing. */
export async function signInCookie({ url, key, email, password }) {
  if (!url || !key || !email || !password) return null;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) return null;
  return sessionCookie(url, data.session);
}
