-- VFA Platform — 0030 · a capability for reading the assistant's log
--
-- Deliberately alone in its own migration, for the same reason as 0011:
-- Postgres allows `alter type ... add value` inside a transaction, but the new
-- value cannot be **used** in the same transaction, and the migration runner
-- wraps every file in one. So the value is added here and used in 0031.
--
-- Its own capability rather than borrowing `news.manage`. The chat log holds
-- what visitors typed, with their IP beside it — that is a different kind of
-- trust from publishing an article, and the person who should read one need not
-- be the person who may read the other.

alter type admin_capability add value if not exists 'chat.read';
