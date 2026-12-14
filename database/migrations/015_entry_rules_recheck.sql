-- Mirror of supabase/migrations/20261215000000_entry_rules_recheck.sql.
-- Entry rules for Russian citizens, rechecked 2026-12-14.
-- Applied on merge to main by .github/workflows/supabase_deploy.yml.
-- UPDATE only. No schema changes, no deletes. Owner must approve merge.
-- Georgia: health and accident insurance is a trip requirement from 01.01.2026.
-- Zone stays green (owner decision 15.12.2026).

UPDATE public.visa_rules
SET source_url = 'https://sr.china-embassy.gov.cn/eng/lsfw/Passports_and_Visas/Visas/202605/t20260526_11917630.htm',
    notes = 'Продлено: МИД КНР (пресс-конференция 01.12.2026, fmprc.gov.cn/rus/.../t20261202_12072097.html) и FAQ посольства КНР (обновлено 04.12.2026): безвиз для 49 стран вкл. РФ до 31.12.2028. 30 дней, цели: бизнес, туризм, визиты, обмен, транзит. Работа/учёба/журналистика — нужна виза.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'china'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Отдельный от материкового Китая режим; въезд в HK обнуляет/завершает пребывание по китайскому безвизу.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'hong_kong'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'ИЗМЕНЕНИЕ: с 15.09.2026 60-дневный безвиз отменён; для РФ остаётся 30 дней по соглашению. Въехавшие до 15.09.2026 остаются до даты в штампе.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'thailand'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Соглашение 12.05.2010 (30 дн.), решение Совмина Турции №2013/4665 — до 60 дн. с 16.05.2013. Не для журналистской деятельности. Сверено 14.12.2026: МИД Турции (mfa.gov.tr) — обычный паспорт РФ без визы для туризма и бизнеса до 60 дней; mid.ru (ред. 17.11.2026) — 30 дн. по соглашению, до 60 дн. по решению №2013/4665, не более 90 дн. за 180. Паспорт: срок действия минимум на 60 дней дольше разрешённого срока пребывания (mfa.gov.tr).',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'turkey'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Риски: отметки Абхазии/Ю.Осетии, место рождения (см. passport_stamps.md). Сверено 14.12.2026: безвиз до 1 года подтверждён (matsne.gov.ge, постановление правительства Грузии, ред. 24.02.2026 — РФ в списке; mid.ru ред. 17.11.2026). НОВОЕ: с 01.01.2026 туристам обязательна медицинская страховка от несчастных случаев на весь срок пребывания, сумма покрытия не менее 30 000 лари, полис грузинской или иностранной компании, на бумаге или электронно, на грузинском или английском; пограничники вправе проверить (постановление правительства Грузии №602 от 26.12.2025, matsne.gov.ge/ka/document/view/6728816). Статус оставлен green (как был); показывать ли требование о страховке и менять ли статус — решение по продукту.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'georgia'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Соглашение РФ–ОАЭ 06.07.2018 (mid.ru). Работа — нужна виза.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'uae'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Постановление 44/NQ-CP; дольше — e-visa до 90 дней.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'vietnam'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Безвиза для обычных паспортов РФ нет (mid.ru, ред. 17.11.2026). Сверено 14.12.2026 по imigrasi.go.id: РФ в списке стран Visa on Arrival; VOA (B1) — однократный въезд, до 30 дней со дня прибытия, продление один раз ещё на 30 дней (итого до 60); стоимость VOA/e-VOA 500 000 IDR; паспорт действителен не менее 6 месяцев; нужен обратный или транзитный билет. С 01.10.2025 обязательна электронная декларация прибытия All Indonesia (allindonesia.imigrasi.go.id), заполняется не ранее чем за 3 дня до прилёта (пресс-релиз иммиграционной службы). Бали: туристический сбор 150 000 IDR на lovebali.baliprov.go.id (официальный портал провинции Бали).',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'indonesia'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'Официальный портал indianvisaonline.gov.in открыт 14.12.2026: параметры e-Tourist подтверждены (раньше значились двукратный въезд — исправлено на многократный). Допустимость e-Visa именно для РФ на портале в этом прогоне напрямую не проверена (подтверждена ранее mid.ru), поэтому статус yellow. Группового безвиза с Индией не будет (АТОР 30.10.2026).',
    last_checked = '2026-12-14'::date,
    zone = 'yellow',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'india'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET notes = 'С 01.08.2026 в аэропорту Каира тест QR-визы 36 $; россиянам можно наличными $ в банках зоны прилёта. Синай (Шарм) — отдельная бесплатная отметка до 15 дн. в этом прогоне не проверялась. Сверено 14.12.2026 по странице посольства РФ в Египте: виза по прилёте или e-Visa на visa2egypt.gov.eg, однократная, 1 месяц, 30 $; бесплатное продление ещё на 2 месяца в «Гавазате»; паспорт действителен не менее 6 месяцев после даты въезда; Южный Синай — бесплатный «синайский штамп» до 15 суток (с 01.05.2021). QR-виза 36 $ в Каире — по пресс-релизу Управления по туризму Египта от 23.07.2026 (пилот с 01.08.2026, параллельно с бумажной визой); текущий статус пилота на 14.12.2026 официально не проверен.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'egypt'
  AND rule_type = 'entry';

UPDATE public.visa_rules
SET day_counting = 'срок соглашением не ограничен; обязательная регистрация по месту пребывания в течение 3 рабочих дней после въезда (гостиница регистрирует при заселении)',
    notes = 'Соглашение 30.11.2000 (mid.ru, ред. 17.11.2026). Регистрация: указ Президента Узбекистана №УП-255 от 01.12.2026 (в силу 02.12.2026), приложение №1, lex.uz/docs/8644096 — регистрация в течение 3 рабочих дней после въезда принимающей стороной через «E-mehmon» или в МВД; гостиницы регистрируют при заселении; срок считается с 00:01 дня после въезда. Освобождены, в частности, приехавшие на срок до 3 рабочих дней и выезжающие в этот срок, и путешествующие не более 3 дней в каждом регионе. Граждане стран СНГ с безвизом регистрируются на срок не более 6 месяцев (п. 10) — это срок регистрации, не запрет на пребывание.',
    last_checked = '2026-12-14'::date,
    zone = 'green',
    status = 'active',
    source_is_official = TRUE,
    updated_at = now()
WHERE citizenship = 'RU'
  AND country_slug = 'uzbekistan'
  AND rule_type = 'entry';
