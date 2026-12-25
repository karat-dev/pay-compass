-- Remember the latest support push in the user's private bot chat.
-- Prefer this supabase/migrations copy: GitHub Actions applies that folder.
-- RLS on support_user_topics is already enabled.

ALTER TABLE public.support_user_topics
    ADD COLUMN IF NOT EXISTS last_push_message_id BIGINT;
