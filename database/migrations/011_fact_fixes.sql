-- Fact fixes: TBC translator step removed, UnionPay limit rewritten, Uber CN source kind set.
-- Mirror of supabase/migrations/20261203000000_fact_fixes.sql.

-- Fix 1: Remove translator-app advice from TBC Georgia guide.
UPDATE public.guide_facts
SET status = 'outdated',
    updated_at = now()
WHERE source_key IN (
    'guide:georgia:1_checklist:facts[4]',
    'step:tbc_georgia:2'
);

-- Fix 2: UnionPay ATM limit — rewrite text, downgrade zone, switch to media source.
UPDATE public.guide_facts
SET fact         = 'У UnionPay для карт российских банков за рубежом потолок снятия — 50 000 ¥ в день и 500 000 ¥ в год (с 21.12.2022). Ваш банк или банкомат может разрешить меньше.',
    zone         = 'yellow',
    source_is_official = FALSE,
    source_url   = 'https://www.rshb.ru/business/business-cards/debit-unionpay',
    source_type  = 'media',
    checked_at   = '2026-12-03'::date,
    updated_at   = now()
WHERE source_key IN (
    'guide:china:5_atms:facts[2]',
    'guide:hong_kong:5_atms:facts[2]',
    'guide:thailand:5_atms:facts[2]',
    'guide:uae:5_atms:facts[2]',
    'guide:turkey:5_atms:facts[2]'
);

-- Fix 3: No DB change (ride_services has no source_kind column).
