-- Same migration as supabase/migrations/20261226_support_last_push_message_id.sql.
-- Prefer the supabase/migrations copy: GitHub Actions applies that folder.
-- RLS on support_user_topics is already enabled.

ALTER TABLE public.support_user_topics
    ADD COLUMN IF NOT EXISTS last_push_message_id BIGINT;
