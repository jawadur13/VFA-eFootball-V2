-- VFA Platform — 0046 · the chat log stops keeping raw IP addresses
-- (audit SEC-12; plan Task 4.5)
--
-- New rows carry `ip_hash` — a salted SHA-256 computed by the app, so the
-- database never sees the address — and a null `ip`. The app truncates
-- `user_agent` before insert (src/server/chat/privacy.ts); there is deliberately
-- NO database CHECK on it, because any CHECK (even NOT VALID) is enforced on
-- every later UPDATE and would make the 150-day IP redaction fail on old rows
-- that hold long user agents.
--
-- What this deliberately does NOT do (controller ruling R3):
--   * it does not drop the `ip` column — it still holds data, and the 150-day
--     redaction job still clears it from old rows;
--   * it does not backfill `ip_hash` from existing addresses, and it does not
--     rewrite, truncate or delete any existing row.

alter table public.chat_messages
  add column if not exists ip_hash text;

comment on column public.chat_messages.ip_hash is
  'Salted SHA-256 of the client address, computed by the app. Cleared with ip after 150 days.';
