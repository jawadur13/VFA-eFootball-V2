-- VFA Platform — 0046 · the chat log stops keeping raw IP addresses
-- (audit SEC-12; plan Task 4.5)
--
-- New rows carry `ip_hash` — a salted SHA-256 computed by the app, so the
-- database never sees the address — and a null `ip`. `user_agent` is bounded.
--
-- What this deliberately does NOT do (controller ruling R3):
--   * it does not drop the `ip` column — it still holds data, and the 150-day
--     redaction job still clears it from old rows;
--   * it does not backfill `ip_hash` from existing addresses, and it does not
--     rewrite, truncate or delete any existing row.
-- The user-agent limit is NOT VALID, so existing longer values are left as
-- they are and only rows written from now on are checked.

alter table public.chat_messages
  add column if not exists ip_hash text;

comment on column public.chat_messages.ip_hash is
  'Salted SHA-256 of the client address, computed by the app. Cleared with ip after 150 days.';

alter table public.chat_messages
  add constraint chat_messages_user_agent_short
  check (user_agent is null or char_length(user_agent) <= 120)
  not valid;
