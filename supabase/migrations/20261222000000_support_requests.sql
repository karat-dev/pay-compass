-- Support requests from the Mini App «?» button.
-- Prefer this supabase/migrations copy: GitHub Actions applies that folder.
-- The browser never reads this table with the anon key. The API uses the service role.
-- Screenshot bytes are not stored here: only name, mime and size. The image is forwarded
-- to the support chat when the bot token and chat id are configured.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS miniapp_support_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    telegram_id BIGINT NOT NULL,
    body TEXT NOT NULL,
    screen TEXT NOT NULL DEFAULT '',
    screenshot_name TEXT,
    screenshot_mime TEXT,
    screenshot_bytes INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_miniapp_support_requests_user
    ON miniapp_support_requests (telegram_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_miniapp_support_requests_created
    ON miniapp_support_requests (created_at DESC);

ALTER TABLE miniapp_support_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.miniapp_support_requests TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
