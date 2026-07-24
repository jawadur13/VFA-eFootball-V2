# VFA Platform — Security & Privacy

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> Extends the RLS design in [02-roles-permissions.md](./02-roles-permissions.md) with operational security and data-handling rules.

## 1. Authentication
- **Supabase Auth (email/password), admin-provisioned only** — no public signup.
- Admin creates a manager account and links it to exactly one team (roadmap M1).
- Sessions are JWT-based; tokens carry the user id, and role is resolved from `profiles`.
- Enforce a **password policy** on account creation (min length, complexity) and support password reset for provisioned users.
- Admin account(s) protected; consider a strong unique password and, if available, MFA on the admin email.

## 2. Authorization (two layers)
1. **App layer:** server actions / route handlers verify session + role before acting (fast rejection, good UX).
2. **Database layer (authoritative):** **Row-Level Security** re-validates on every query regardless of client. RLS is the real boundary — the app layer is convenience, not the gate.
- Managers are scoped to **own-team, column-limited** writes (branding only). Ownership is enforced by RLS, never assumed from the client.
- Derived data (standings, leaderboards) is not writable by managers or the public.

## 3. Key & Secret Management
- **Anon key** (public): only ever exposes RLS-guarded public reads.
- **Service role key:** server-side only, never in the client bundle, never in git. Used only where strictly necessary.
- All secrets via env vars (see [09-environment-devops.md](./09-environment-devops.md) §2); `.env*` git-ignored; rotate on suspected leak.

## 4. Input Validation & Abuse Prevention
- Validate/sanitize all writes on the server (types, ranges — e.g. scores ≥ 0, a player stat belongs to one of the two teams in that match).
- Escape/handle user-provided content (bios, news) to prevent stored XSS.
- **Rate-limit** auth (login/reset) and mutation endpoints to deter brute force/abuse.
- File uploads (logos/photos): restrict type and size, store in Supabase Storage with admin/own-team write policies only.

## 5. Data Privacy (PII)
- **Minimize PII.** In-game **players are data, not users** — store only what the product needs (name, photo, stats). Avoid real-world personal data for players.
- The only real accounts are **admins and managers** (email + auth credentials). Do not collect unnecessary personal fields.
- Public pages expose only intentionally public info (team/player profiles, results, stats).
- Manager emails and auth data are never publicly exposed.

## 6. Season Export / Backup Handling
- The season **export** (admin-only) may contain the full dataset — treat the generated file as sensitive.
- Download is restricted to admins (enforced server-side + RLS on any temp records).
- Do not leave export artifacts in a public Storage bucket; generate on demand and deliver directly to the admin, or store in a private, admin-only location.

## 7. Transport & Storage Security
- HTTPS everywhere (Vercel + Supabase default).
- Storage buckets: public-read only for **published media**; all writes admin/own-team restricted.
- Managed DB backups enabled (see devops §9).

## 8. Logging & Incident Basics
- Do not log secrets, tokens, or full PII.
- Keep auth and error logs (Vercel + Supabase) for troubleshooting.
- On suspected key compromise: rotate keys, invalidate sessions, review logs.

## 9. Pre-Launch Security Checklist (M5)
- [ ] Service role key absent from client bundle (verified).
- [ ] Full RLS matrix passes (see [11-testing-strategy.md](./11-testing-strategy.md)).
- [ ] Rate limiting on auth + mutations.
- [ ] Upload type/size limits enforced.
- [ ] Export download restricted to admins; no public export artifacts.
- [ ] No sensitive data in logs.
- [ ] Password policy + reset flow working.
