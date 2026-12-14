-- DMK taxi meter fee and India e-Tourist day counting, checked 2026-12-14.
-- Applied on merge to main by .github/workflows/supabase_deploy.yml.
-- UPDATE only. Owner must approve merge.

-- Don Mueang taxi: meter + 50 THB to the driver, passenger pays tolls.
-- Official AOT page. Zone is green. City fare (dmk_taxi_fare) stays a gap.
UPDATE public.airport_facts
SET fact = 'Такси по счётчику: +50 THB сбор аэропорта водителю, платные дороги — пассажир.',
    zone = 'green',
    status = 'active',
    source_url = 'https://chiangmai.airportthai.co.th/service/transportation/detail/211',
    source_type = 'official',
    source_is_official = TRUE,
    checked_at = '2026-12-14'::date,
    unknown_zone = NULL,
    legacy = '{"airport": "DMK", "checked_at": "2026-12-14", "country": "thailand", "decision_needed": null, "needs_owner_check": false, "source": "https://chiangmai.airportthai.co.th/service/transportation/detail/211", "source_type": "official", "status": "confirmed", "text": "Такси по счётчику: +50 THB сбор аэропорта водителю, платные дороги — пассажир.", "topic": "taxi", "unknown_zone": null}'::jsonb,
    updated_at = now()
WHERE source_key = 'airport:thailand|DMK|taxi';

UPDATE public.transport_measurements
SET details = jsonb_set(
        details,
        '{date_basis}',
        to_jsonb('Страница AOT Taxi-Meter / Don Mueang Airport Taxi Service, даты обновления нет, снимок 2026-12-14. Счётчик плюс 50 бат водителю.'::text)
    ),
    legacy = jsonb_set(
        legacy,
        '{date_basis}',
        to_jsonb('Страница AOT Taxi-Meter / Don Mueang Airport Taxi Service, даты обновления нет, снимок 2026-12-14. Счётчик плюс 50 бат водителю.'::text)
    ),
    updated_at = now()
WHERE source_key = 'dmk_taxi_airport_surcharge';

UPDATE public.transport_measurements
SET details = jsonb_set(
        details,
        '{date_basis}',
        to_jsonb('Страница AOT Taxi-Meter / Don Mueang Airport Taxi Service, даты обновления нет, снимок 2026-12-14. Платные дороги платит пассажир.'::text)
    ),
    legacy = jsonb_set(
        legacy,
        '{date_basis}',
        to_jsonb('Страница AOT Taxi-Meter / Don Mueang Airport Taxi Service, даты обновления нет, снимок 2026-12-14. Платные дороги платит пассажир.'::text)
    ),
    updated_at = now()
WHERE source_key = 'dmk_taxi_tolls';

-- City fare stays unknown. Drop the owner-check note on the same AOT page.
UPDATE public.transport_measurements
SET details = jsonb_set(
        details,
        '{sources_checked,1,note}',
        to_jsonb('снимок 2026-12-14: счётчик и доплата 50 бат подтверждены, готовой цены до города нет'::text)
    ),
    legacy = jsonb_set(
        legacy,
        '{sources_checked,1,note}',
        to_jsonb('снимок 2026-12-14: счётчик и доплата 50 бат подтверждены, готовой цены до города нет'::text)
    ),
    updated_at = now()
WHERE source_key = 'dmk_taxi_fare'
  AND details #>> '{sources_checked,1,url}' = 'https://chiangmai.airportthai.co.th/service/transportation/detail/211';

-- India e-Tourist: multiple entry. Zone stays yellow: e-Visa for a Russian
-- passport was not re-checked on the portal.
UPDATE public.visa_rules
SET day_counting = 'e-Tourist 1 месяц (30 дней): многократный въезд, не продлевается; 1-летняя (365 дн.) и 5-летняя e-Tourist — многократные, не более 180 дней в календарный год',
    source_is_official = TRUE,
    zone = 'yellow',
    status = 'active',
    last_checked = '2026-12-14'::date,
    notes = 'Официальный портал indianvisaonline.gov.in открыт 14.12.2026: параметры e-Tourist подтверждены. Допустимость e-Visa именно для РФ подтверждена ранее mid.ru. Группового безвиза с Индией не будет (АТОР 30.10.2026).',
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'india'
  AND rule_type = 'entry';
