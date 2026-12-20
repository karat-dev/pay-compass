-- Memo feedback queue for the Mini App. Same file as database/migrations/016_memo_feedback.sql.
-- Prefer this supabase/migrations copy: GitHub Actions applies that folder.
-- The browser never reads this table with the anon key. The API uses the service role.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS miniapp_memo_feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    telegram_id BIGINT NOT NULL,
    category TEXT NOT NULL DEFAULT 'pdf' CHECK (category = 'pdf'),
    template_version TEXT NOT NULL DEFAULT 'v4_branded',
    body TEXT NOT NULL DEFAULT '',
    trip_id TEXT,
    country_slug TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_miniapp_memo_feedback_user
    ON miniapp_memo_feedback (telegram_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_miniapp_memo_feedback_created
    ON miniapp_memo_feedback (created_at DESC);

ALTER TABLE miniapp_memo_feedback ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.miniapp_memo_feedback TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
