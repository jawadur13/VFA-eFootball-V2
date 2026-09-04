-- VFA Platform — 0031 · what people asked the assistant
--
-- The assistant answers visitors' questions about the league. This is the
-- record of those exchanges: what was asked, what it said, and — for the ones
-- it turned down — why.
--
-- **It is written by the service role and read by nobody but an admin holding
-- `chat.read`.** Not by the person who asked it, either: a visitor typing into
-- a box has no way to read the box back, and anonymous rows that anonymous
-- users can select are a table waiting to be scraped.
--
-- The refusals matter as much as the answers. A question the assistant declined
-- is either a visitor asking something reasonable that it wrongly refused — a
-- bug in the prompt — or somebody probing what it will do, which is worth
-- seeing. Both are invisible unless they are written down.
--
-- `ip` is personal data. It is cleared after 150 days by the same cron that
-- keeps the database awake; the question and the answer stay, because those are
-- what tell you how the league uses this.

create table chat_messages (
  id             uuid primary key default gen_random_uuid(),

  -- A random id the browser holds for the tab. Groups one conversation without
  -- identifying anybody: it is not a user, not a cookie, and dies with the tab.
  session_id     text not null,

  question       text not null,
  -- Null when the assistant never got to answer — refused, rate limited, or
  -- the model failed.
  answer         text,

  outcome        text not null,
  -- Only for `refused`: which rule turned it down, so a prompt that refuses too
  -- much can be found and loosened.
  refusal_reason text,

  ip             text,
  user_agent     text,
  -- What the visitor wrote in, as the model detected it. The site is in
  -- English; how many people ask in Bangla is a thing worth knowing.
  language       text,

  -- What it cost and how long it took. The numbers that decide whether the free
  -- tier is enough and whether the answer cache is worth building.
  tokens_in      int,
  tokens_out     int,
  latency_ms     int,
  model          text,
  cached         boolean not null default false,

  created_at     timestamptz not null default now(),

  constraint chat_messages_outcome_valid
    check (outcome in ('answered', 'refused', 'rate_limited', 'error')),
  -- A refusal without a reason is a row that cannot be acted on.
  constraint chat_messages_refusal_has_reason
    check (outcome <> 'refused' or refusal_reason is not null)
);

-- The log is read newest-first and filtered by outcome, which is the whole of
-- how the admin page uses it.
create index chat_messages_recent_idx on chat_messages (created_at desc);
create index chat_messages_outcome_idx on chat_messages (outcome, created_at desc);
-- Finding whether a question has been asked before — the answer cache in a
-- later phase reads this, and so does "what do people actually ask".
create index chat_messages_question_idx on chat_messages
  using gin (to_tsvector('simple', question));

alter table chat_messages enable row level security;

-- Read: admins holding `chat.read`. No anon policy at all, so the grant of
-- `select` to anon in 0003 reaches nothing here.
create policy chat_messages_read on chat_messages
  for select using (public.has_capability('chat.read'));

-- Write: the service role only. The route handler holds the secret key; a
-- visitor's browser never touches this table.
create policy chat_messages_write on chat_messages
  for insert with check (public.is_service_role());

-- Clearing the IP after 150 days, and nothing else about a row.
create policy chat_messages_redact on chat_messages
  for update using (public.is_service_role())
  with check (public.is_service_role());
