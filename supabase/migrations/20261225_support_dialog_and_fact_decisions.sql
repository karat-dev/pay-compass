-- Two-way Mini App support dialog and owner replies to #сверка cards.
-- Prefer this supabase/migrations copy: GitHub Actions applies that folder.
-- The browser never reads these tables with the anon key. The API uses the service role.
-- miniapp_support_requests.id is UUID (see 20261222000000_support_requests.sql),
-- so miniapp_support_messages.request_id is UUID as well.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

ALTER TABLE public.miniapp_support_requests
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open';

ALTER TABLE public.miniapp_support_requests
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.miniapp_support_requests
    ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'miniapp_support_requests_status_check'
    ) THEN
        ALTER TABLE public.miniapp_support_requests
            ADD CONSTRAINT miniapp_support_requests_status_check
            CHECK (status IN ('open', 'waiting_user', 'closed'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_miniapp_support_requests_user_status
    ON public.miniapp_support_requests (telegram_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.support_user_topics (
    telegram_id BIGINT PRIMARY KEY,
    group_chat_id BIGINT NOT NULL,
    topic_id BIGINT NOT NULL,
    topic_title TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.miniapp_support_messages (
    id BIGSERIAL PRIMARY KEY,
    request_id UUID NOT NULL REFERENCES public.miniapp_support_requests(id) ON DELETE CASCADE,
    telegram_id BIGINT NOT NULL,
    sender TEXT NOT NULL CHECK (sender IN ('user', 'admin', 'ai')),
    text TEXT NOT NULL DEFAULT '',
    telegram_file_id TEXT,
    mime_type TEXT,
    telegram_message_id BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_miniapp_support_messages_request_created
    ON public.miniapp_support_messages (request_id, created_at);

CREATE TABLE IF NOT EXISTS public.fact_check_decisions (
    id BIGSERIAL PRIMARY KEY,
    country TEXT NOT NULL DEFAULT '',
    fact_ref TEXT NOT NULL DEFAULT '',
    decision_text TEXT NOT NULL,
    admin_telegram_id BIGINT NOT NULL,
    source_chat_id BIGINT,
    source_message_id BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.miniapp_support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_user_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.miniapp_support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fact_check_decisions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.miniapp_support_requests TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.support_user_topics TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.miniapp_support_messages TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fact_check_decisions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.miniapp_support_messages_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.fact_check_decisions_id_seq TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
