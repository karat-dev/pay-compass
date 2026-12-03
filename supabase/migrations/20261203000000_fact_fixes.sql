-- Fact fixes: TBC translator step removed, UnionPay limit rewritten, Uber CN source kind set.
-- Applied on merge to main by .github/workflows/supabase_deploy.yml. Owner must approve merge.

-- Fix 1: Remove translator-app advice from TBC Georgia guide.
-- guide:georgia:1_checklist:facts[4] and step:tbc_georgia:2 are deactivated.
UPDATE public.guide_facts
SET status = 'outdated',
    updated_at = now()
WHERE source_key IN (
    'guide:georgia:1_checklist:facts[4]',
    'step:tbc_georgia:2'
);

-- Fix 2: UnionPay ATM limit — rewrite text, downgrade zone, switch to media source.
-- New source: https://www.rshb.ru/business/business-cards/debit-unionpay (checked 2026-12-03,
-- document date 2024-02-22). Zone changes from green to yellow; source is no longer official.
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

-- Fix 3: Uber China — source kind is official (uber.com/global/en/cities/ is the official
-- Uber cities page; checked 2026-10-31). The ride_services table has no source_kind column,
-- so no ride_services row is changed here.
-- No DB change needed for fix 3.
