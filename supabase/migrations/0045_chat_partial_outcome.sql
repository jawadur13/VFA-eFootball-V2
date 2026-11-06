-- VFA Platform — 0045 · a cut-off answer is logged as one
-- (audit CHAT-2; plan Task 4.3)
--
-- An answer that stopped halfway — the stream stalled past the deadline, the
-- model stopped for length or safety, or the visitor pressed Stop — was logged
-- as `answered`, because that was the only outcome with text in it. It is now
-- `partial`, with the reason in `refusal_reason`.
--
-- The check is replaced, not edited in place: dropped and re-added with the
-- wider list. NOT VALID, so existing rows are not re-scanned; every one of
-- them already satisfies the narrower list this one contains. New rows are
-- checked as before.

alter table public.chat_messages drop constraint chat_messages_outcome_valid;

alter table public.chat_messages
  add constraint chat_messages_outcome_valid
  check (outcome in ('answered', 'partial', 'refused', 'rate_limited', 'error'))
  not valid;
