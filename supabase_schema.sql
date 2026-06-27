-- PostgreSQL Schema for Half or Full (Supabase)
-- Mirrors SQLite schema in src/db/schema.ts but uses PostgreSQL syntax and datatypes.

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

-- 1. Ledgers
CREATE TABLE IF NOT EXISTS public.ledgers (
    id         UUID PRIMARY KEY,
    ledger_key TEXT NOT NULL,
    name       TEXT NOT NULL,
    short_code TEXT NOT NULL,
    role       TEXT NOT NULL CHECK (role IN ('owner', 'member')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

-- 2. Categories
CREATE TABLE IF NOT EXISTS public.categories (
    id          UUID PRIMARY KEY,
    ledger_key  TEXT NOT NULL,
    name        TEXT NOT NULL,
    icon        TEXT NOT NULL DEFAULT 'more_horiz',
    is_default  BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
);

-- 3. Logs
CREATE TABLE IF NOT EXISTS public.logs (
    id            UUID PRIMARY KEY,
    ledger_key    TEXT NOT NULL,
    amount        DOUBLE PRECISION NOT NULL,
    category_id   UUID NOT NULL,
    description   TEXT,
    paid_by       TEXT NOT NULL CHECK (paid_by IN ('owner', 'member')),
    split_type    TEXT NOT NULL CHECK (split_type IN ('half', 'full')),
    status        TEXT NOT NULL DEFAULT 'unsettled' CHECK (status IN ('unsettled', 'settled')),
    settlement_id UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at    TIMESTAMPTZ,
    sync_status   TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
);

-- 4. Settlements
CREATE TABLE IF NOT EXISTS public.settlements (
    id          UUID PRIMARY KEY,
    ledger_key  TEXT NOT NULL,
    settled_by  TEXT NOT NULL CHECK (settled_by IN ('owner', 'member')),
    settled_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
);

-- 5. Ledger State
CREATE TABLE IF NOT EXISTS public.ledger_state (
    id                  UUID PRIMARY KEY,
    ledger_key          TEXT NOT NULL UNIQUE,
    settle_requested_by TEXT CHECK (settle_requested_by IN ('owner', 'member')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ,
    sync_status         TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
);

-- -----------------------------------------------------------------------------
-- Enable Row Level Security (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.ledgers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_state ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- RLS Policies (using x-ledger-key header)
-- -----------------------------------------------------------------------------

-- Extract the ledger key from HTTP headers using:
-- current_setting('request.headers', true)::json->>'x-ledger-key'

-- 1. Ledgers Policies
CREATE POLICY select_ledgers ON public.ledgers
    FOR SELECT
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY insert_ledgers ON public.ledgers
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY update_ledgers ON public.ledgers
    FOR UPDATE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'))
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY delete_ledgers ON public.ledgers
    FOR DELETE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

-- 2. Categories Policies
CREATE POLICY select_categories ON public.categories
    FOR SELECT
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY insert_categories ON public.categories
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY update_categories ON public.categories
    FOR UPDATE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'))
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY delete_categories ON public.categories
    FOR DELETE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

-- 3. Logs Policies
CREATE POLICY select_logs ON public.logs
    FOR SELECT
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY insert_logs ON public.logs
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY update_logs ON public.logs
    FOR UPDATE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'))
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY delete_logs ON public.logs
    FOR DELETE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

-- 4. Settlements Policies
CREATE POLICY select_settlements ON public.settlements
    FOR SELECT
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY insert_settlements ON public.settlements
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY update_settlements ON public.settlements
    FOR UPDATE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'))
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY delete_settlements ON public.settlements
    FOR DELETE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

-- 5. Ledger State Policies
CREATE POLICY select_ledger_state ON public.ledger_state
    FOR SELECT
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY insert_ledger_state ON public.ledger_state
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY update_ledger_state ON public.ledger_state
    FOR UPDATE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'))
    WITH CHECK (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

CREATE POLICY delete_ledger_state ON public.ledger_state
    FOR DELETE
    TO anon, authenticated
    USING (ledger_key = (current_setting('request.headers', true)::json->>'x-ledger-key'));

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

GRANT ALL ON public.ledgers TO anon, authenticated;
GRANT ALL ON public.categories TO anon, authenticated;
GRANT ALL ON public.logs TO anon, authenticated;
GRANT ALL ON public.settlements TO anon, authenticated;
GRANT ALL ON public.ledger_state TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- Realtime Publication
-- -----------------------------------------------------------------------------

-- Add tables to the supabase_realtime publication if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ledgers;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.logs;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.settlements;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ledger_state;
  END IF;
END $$;
