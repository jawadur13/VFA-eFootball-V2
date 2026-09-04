# 12 · Security and privacy

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The permission model is [02-roles-permissions.md](./02-roles-permissions.md);
> this is everything around it.

## 1 · Authentication

Supabase Auth, email and password. There is **no public sign-up**: an admin
creates every account, which is right for a closed league and removes an entire
class of abuse.

The session lives in a cookie written by `@supabase/ssr`. `src/proxy.ts` refreshes
it on every matched request and applies role guards — `/admin/*` for admins,
`/dashboard/*` for managers, and a signed-in visitor is bounced away from
`/login`. Those guards are defence in depth; the real gates are
`requireCapability()` in each action and RLS underneath.

Sign-in is rate-limited: ten attempts per quarter hour from one address, cleared
by a correct password. That counter is per server instance — see
[10-non-functional-requirements.md](./10-non-functional-requirements.md) §3 for
what that does and does not buy.

## 2 · Authorization

Every table has RLS enabled and explicit policies. `authenticated` has no blanket
grants: writes to `standings` are revoked outright, and `audit_log` is not
writable by anyone but the service role.

The service key is used in exactly two places — the audit log, and creating or
deleting accounts — and never reaches the browser. Everything else runs as the
signed-in user, so a mistake in the app cannot exceed what that person is
allowed to do.

## 3 · Uploads

One public bucket, four folders: `teams/`, `players/`, `managers/`, `news/`.

- The bucket itself enforces **2 MB** and an image allow-list, so a bad upload is
  rejected before it reaches the app.
- `can_write_media()` decides the folder: `teams/<id>/` accepts an admin with
  `teams.manage` **or that club's own manager**, and the other folders accept
  only the matching capability.
- Files travel from the browser straight to Storage, so the same JWT and the
  same policies apply as anywhere else.

`rls-check` proves this rather than assuming it: a manager can upload their own
club's crest, cannot touch another club's, cannot upload player photos, and a
results-only admin cannot upload at all.

## 4 · Content safety

The markdown editor stores markdown and the renderer builds React elements. It
has **no HTML path at all** — nothing in it can emit markup — so a rule point
containing `<script>` renders as those words. Stored XSS is impossible by
construction rather than by remembering to turn a sanitiser on.

Link targets are restricted to site-relative paths, in-page anchors and
`http(s)`. Anything else is refused on save and would not be followed if it
somehow got in, which rules out `javascript:` and `data:` without a blocklist
that has to be kept current.

SVG crests are optimised by `next/image`, which is off by default because SVG can
carry scripts. It is enabled together with the hardening Next documents: served
as an attachment, under a CSP that forbids scripts and sandboxes the document.

The assistant's answers render through that same parser. A language model can be
talked into writing `<script>` far more easily than an admin can be, and the
answer to that here is not a sanitiser to remember but the fact that there is
nowhere for markup to go: the parser emits nodes. Model output is one more
untrusted string arriving at a renderer that has never been able to produce
HTML.

## 5 · Accountability

`audit_log` records actor, action, entity, before and after, append-only. With
several admins, an irreversible season close and an owner-only reopen, "who
changed that score?" is a real question.

Auditing never breaks the thing it describes: a failure to write a log entry is
logged to the console and swallowed.

## 6 · Data held

Managers: name, nickname, optional bio, socials, photo. Players: name, position,
shirt number, optional photo. Accounts: an email address, held by Supabase Auth.
No addresses, no payment data, nothing special-category.

Neither people nor clubs are ever deleted, because their history is the point —
they are retired instead. A player with no recorded statistics can be hard
deleted, which covers the typo case without endangering an archive.

### The assistant's log

`chat_messages` holds every exchange: the question, the answer, a random
per-tab session id, the address it came from, the user agent, and what it cost.
Written by the service role, readable only with `chat.read`, and never readable
by the person who asked — a visitor typing into a box has no way to read the box
back, and anonymous rows that anonymous users may select are a table waiting to
be scraped.

**The IP is cleared after 150 days.** Not the row: the address, and only the
address. Questions and answers stay, because those say how the league uses this
and say nothing about who asked. The clearing runs daily as part of
`/api/keep-alive`, and there is no way for an admin to edit any of these rows —
a log somebody can tidy up says whatever the tidier preferred.

Refusals are logged with the reason. That is the half of this worth reading: a
refused question is either a fair one the prompt wrongly turned down — a bug
that is otherwise completely invisible, because the person who hit it simply
went away — or somebody finding out what the assistant will do.

**What leaves the building.** Questions go to Google's Gemini API. On the free
tier, outside the EEA, UK and Switzerland, Google may use them to improve its
products; the paid tier does not. This is not disclosed in the widget, by
decision — the league's members are told in the printed documents shared with
them, and that is where it belongs. Nothing about a visitor is sent beyond the
question itself: no address, no session, no account, no page they came from.

## 7 · Secrets

`.env.local` is git-ignored and `.env.example` carries no values. Production
secrets live in Vercel; CI reads them from repository secrets and skips the jobs
that need them when they are absent, rather than failing.
