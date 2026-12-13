-- Owner answers of 20–25.10.2026 for the 10 «Нужно решение» facts,
-- plus the three Т—Ж facts approved on 08.12.2026.
-- Applied on merge to main by .github/workflows/supabase_deploy.yml.
-- Owner must approve merge. Do not edit applied migrations.

-- Items 1, 2, 4, 6: local-account gaps stay «не исследовано». Clear the flag only.
UPDATE public.guide_facts
SET decision_needed = NULL,
    updated_at = now()
WHERE source_key IN (
    'guide:china:3_local_wallets_cards:subsections.local_card[0]',
    'guide:hong_kong:3_local_wallets_cards:subsections.local_card[0]',
    'guide:uae:3_local_wallets_cards:subsections.local_card[0]',
    'guide:turkey:3_local_wallets_cards:subsections.local_card[0]'
);

-- Item 3: Thailand local account. The Bangkok Bank / Kasikorn line is not shown.
-- Same gap wording as the other local-account rows. Public text names no bank.
UPDATE public.guide_facts
SET fact = 'Счёт в банке Таиланда для туриста — не исследовано.',
    zone = 'yellow',
    status = 'gap',
    source_url = NULL,
    source_type = 'official',
    source_is_official = TRUE,
    decision_needed = NULL,
    unknown_zone = NULL,
    updated_at = now()
WHERE source_key = 'guide:thailand:3_local_wallets_cards:subsections.local_card[0]';

-- Items 5 and 7: Turkey QR and UnionPay cash lines stay hidden (refuted).
-- Decided zone is red. Public fact text already has no bank name.
UPDATE public.guide_facts
SET zone = 'red',
    max_zone = 'red',
    status = 'refuted',
    decision_needed = NULL,
    updated_at = now()
WHERE source_key IN (
    'guide:turkey:2_pay_on_site:facts[1]',
    'guide:turkey:5_atms:facts[5]'
);

-- Items 8 and 9: owner check 25.10.2026, «на следующий рабочий день».
-- Owner decision 14.12.2026: zone is green, same as the fact-check report.
-- verified_by and checked_at stay the owner's check. Source kind is unchanged,
-- so the public stamp stays the date, not «сверено».
UPDATE public.guide_facts
SET status = 'active',
    zone = 'green',
    checked_at = '2026-10-25'::date,
    verified_by = 'owner',
    decision_needed = NULL,
    updated_at = now()
WHERE source_key IN (
    'guide:georgia:1_checklist:facts[1]',
    'guide:georgia:3_local_wallets_cards:subsections.local_card[0]'
);

-- Item 10: neutral form fact. No refusal warning, no bank name.
UPDATE public.guide_facts
SET fact = 'В анкете просят указать происхождение дохода — подготовьте ответ заранее.',
    zone = 'yellow',
    status = 'active',
    decision_needed = NULL,
    updated_at = now()
WHERE source_key = 'guide:georgia:3_local_wallets_cards:subsections.local_card[6]';

-- step:tbc_georgia:21 contradicted the same decision (refusal without explanation).
-- Same neutral sentence. The old page is not an official source for this wording.
UPDATE public.guide_facts
SET fact = 'В анкете просят указать происхождение дохода — подготовьте ответ заранее.',
    zone = 'yellow',
    status = 'active',
    source_type = 'СМИ (заинтересованный источник)',
    source_is_official = FALSE,
    decision_needed = NULL,
    updated_at = now()
WHERE source_key = 'step:tbc_georgia:21';

-- Fact B1: China visa-free regime for Russian passports extended to 31.12.2028.
UPDATE public.visa_rules
SET regime_expiry_or_trial_end = '2028-12-31'::date,
    user_wording_ru = 'въезд без визы до 30 дней, действует до 31.12.2028',
    source_url = 'https://cs.mfa.gov.cn/zyxx/202612/t20261201_12070696.html',
    source_is_official = TRUE,
    zone = 'green',
    status = 'active',
    last_checked = '2026-12-08'::date,
    notes = 'Подтверждено МИД КНР 20.05.2026, посольством КНР в РФ и FAQ посольства (sr.china-embassy.gov.cn 26.05.2026). Работа/учёба/журналистика — нужна виза. Не выводится из правил 240ч транзита. Продлено уведомлением консульской службы МИД КНР 01.12.2026 до 24:00 31.12.2028; прежний срок для РФ — 31.12.2027',
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'china'
  AND rule_type = 'entry';

UPDATE public.airport_facts
SET fact = 'Безвиз для паспорта РФ до 30 дней, включая транзит, продлён до 31.12.2028.',
    source_url = 'https://cs.mfa.gov.cn/zyxx/202612/t20261201_12070696.html',
    source_type = 'official',
    source_is_official = TRUE,
    zone = 'green',
    status = 'active',
    checked_at = '2026-12-08'::date,
    updated_at = now()
WHERE source_key = 'airport:china|—|visa';

-- Route measurements that still cited the deleted 20.05.2026 notice.
UPDATE public.transport_measurements
SET source_url = 'https://cs.mfa.gov.cn/zyxx/202612/t20261201_12070696.html',
    source_date = '2026-12-01'::date,
    updated_at = now()
WHERE source_key = 'china_visa_free_days';

UPDATE public.transport_measurements
SET value_text = '2028-12-31',
    source_url = 'https://cs.mfa.gov.cn/zyxx/202612/t20261201_12070696.html',
    source_date = '2026-12-01'::date,
    updated_at = now()
WHERE source_key = 'china_visa_free_until';

-- Fact B2: China police registration within 24 hours (official, green).
INSERT INTO public.guide_facts (
    source_key, country_slug, topic, fact, zone, status,
    source_url, source_type, source_is_official, checked_at,
    verified_by, max_zone, needs_owner_check, decision_needed, unknown_zone,
    instruction_id, step_n, issuer, payment_system
) VALUES (
    'guide:china:1_checklist:facts[5]',
    'china',
    '1_checklist',
    'Если вы живёте не в гостинице (квартира, у друзей), вас или принимающую сторону нужно зарегистрировать в полиции по месту проживания в течение 24 часов после заселения; можно онлайн на платформе NIA. В гостинице регистрирует гостиница. За нарушение — предупреждение, возможен штраф до 2 000 ¥ (Закон о въезде и выезде, ст. 39 и 76).',
    'green',
    'active',
    'https://wb.beijing.gov.cn/home/zwxx/zcfg/flfg/202407/t20240704_3738275.html',
    'official',
    TRUE,
    '2026-12-08'::date,
    NULL,
    NULL,
    FALSE,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL
)
ON CONFLICT (source_key) DO UPDATE SET
    fact = EXCLUDED.fact,
    zone = EXCLUDED.zone,
    status = EXCLUDED.status,
    source_url = EXCLUDED.source_url,
    source_type = EXCLUDED.source_type,
    source_is_official = EXCLUDED.source_is_official,
    checked_at = EXCLUDED.checked_at,
    decision_needed = EXCLUDED.decision_needed,
    updated_at = now();

-- Fact B3: UAE health insurance is a recommendation for visa-free entry (yellow).
-- Source is the Abu Dhabi tourism portal, not an immigration authority, so the stamp is not «сверено».
INSERT INTO public.guide_facts (
    source_key, country_slug, topic, fact, zone, status,
    source_url, source_type, source_is_official, checked_at,
    verified_by, max_zone, needs_owner_check, decision_needed, unknown_zone,
    instruction_id, step_n, issuer, payment_system
) VALUES (
    'guide:uae:1_checklist:facts[1]',
    'uae',
    '1_checklist',
    'Медицинская страховка — условие оформления туристических и визитных виз ОАЭ (ICP, GDRFA Dubai). Для безвизового въезда россиян прямого требования у иммиграционных органов не нашли; туристический портал Абу-Даби пишет, что все посетители должны иметь медстраховку. Рекомендуем оформить полис на весь срок поездки.',
    'yellow',
    'active',
    'https://visitabudhabi.ae/en/faqs',
    'tourism portal',
    FALSE,
    '2026-12-08'::date,
    NULL,
    NULL,
    FALSE,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL
)
ON CONFLICT (source_key) DO UPDATE SET
    fact = EXCLUDED.fact,
    zone = EXCLUDED.zone,
    status = EXCLUDED.status,
    source_url = EXCLUDED.source_url,
    source_type = EXCLUDED.source_type,
    source_is_official = EXCLUDED.source_is_official,
    checked_at = EXCLUDED.checked_at,
    decision_needed = EXCLUDED.decision_needed,
    updated_at = now();
