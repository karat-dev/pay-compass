/** First-launch stories. The seen flag stays in localStorage, not on the server. */

import { esc } from "./ui.js";

export const STORY_COUNT = 8;
export const ONBOARDING_KEY = "ut.onboarding.seen";

export const STORY_DOCS = {
  consent: {
    title: "Текст согласия",
    body: "Согласие нужно только для функций с личными данными: паспорт, способы оплаты и номера программ. Они остаются на этом устройстве и в облаке Telegram. На сервер приложения их не отправляем. Справочники открываются и без согласия. Дата текста: 16.10.2026.",
  },
  policy: {
    title: "Политика обработки персональных данных",
    body: "Политика бота обновлена 23.12.2026. В мини-приложении паспорт, способы оплаты и номера программ не уходят на сервер. Памятка PDF уходит в чат только по вашей кнопке и не сохраняется у нас. Справочники можно читать без согласия. Вопросы о данных — командой /privacy в боте.",
  },
};

const STORIES = [
  {
    gradient: "linear-gradient(160deg,#3a7bfd 0%,#7b4dff 55%,#ff5fa2 100%)",
    art: "🌍",
    badge: "✓ Бесплатно",
    title: "Помощник в поездках за границу",
    lead: "Для граждан России. Все маршруты, рекомендации и справочники — бесплатно.",
    points: ["📱 Сим-карты, страховка и оплата", "✈️ Честное сравнение маршрутов", "🚕 Транспорт: ориентиры цен и времени", "📄 Памятка в PDF — прямо в чат"],
    highlight: "✅ Сверенные сведения для поездки",
    foot: "Сейчас сервис работает только для граждан РФ. Следите за обновлениями.",
  },
  {
    gradient: "linear-gradient(160deg,#00b37e 0%,#0aa5c9 55%,#3a5bff 100%)",
    art: "🇹🇭",
    title: "Подготовка к поездке",
    lead: "Что учесть до поездки: страховка, связь и оплата — с датой сверки.",
    points: ["🛡 Какую страховку выбрать", "📶 Где взять связь и интернет", "💳 Какой картой платить", "🏷 Сколько стоят услуги на месте"],
    highlights: ["✅ У каждого совета — дата сверки", "✨ Полезные советы для поездки"],
    foot: "Данные — ориентир, условия могут меняться. Пример карточки: не сверено.",
  },
  {
    gradient: "linear-gradient(160deg,#ff7a3d 0%,#ff3d7f 50%,#8a3dff 100%)",
    art: "✈️",
    title: "Честное сравнение маршрутов",
    lead: "Не цена билета, а то, что меняет поездку: багаж, пересадки, риски — с датой сверки.",
    points: ["🧳 Включён ли багаж", "⏱ Сколько длится пересадка", "⚠️ Смена аэропорта и риски", "🔗 Отдельные билеты — риски"],
    highlight: "✨ …и что ещё влияет на поездку",
    foot: "Пример сравнения: не сверено.",
  },
  {
    gradient: "linear-gradient(160deg,#087fbd 0%,#5347db 55%,#bd45db 100%)",
    art: "🚕",
    title: "Трансферы и транспорт",
    lead: "Сравните, как доехать: такси и общественный транспорт — по времени и расходам.",
    points: ["💰 Ориентиры стоимости и времени", "🚦 Час пик — условие замера", "📅 Видно, когда проверяли данные"],
    highlight: "✅ Понятнее, как добраться",
    foot: "Это пример. Реальные значения могут отличаться. Дата сверки в примере: 02.11.2026.",
  },
  {
    gradient: "linear-gradient(160deg,#176caa 0%,#246d9c 35%,#008d82 70%,#38b187 100%)",
    art: "📄",
    title: "Всё нужное — с собой",
    lead: "Выберите полезное для поездки, сохраните и поделитесь с попутчиками.",
    points: ["💬 PDF придёт в чат Telegram", "✅ В PDF — только нужные блоки"],
    highlight: "👥 Перешлите попутчикам",
    foot: "Дата в примере: 01.11.2026.",
  },
  {
    gradient: "linear-gradient(160deg,#773dd4 0%,#b63eb9 50%,#eb667c 100%)",
    art: "🇨🇳",
    title: "Оплата, связь, транспорт и въезд",
    lead: "Практические ответы по странам: чем платить, как подключить связь, передвигаться и подготовиться к въезду.",
    points: ["🔎 Ответы по стране и теме", "📅 Источники и даты сверки"],
    highlight: "🆓 Основные функции бесплатно",
    foot: "У факта — источник и дата сверки. Например: официальный сайт · 02.11.2026.",
  },
  {
    gradient: "linear-gradient(160deg,#d54b27 0%,#c42f6b 50%,#6b35bc 100%)",
    art: "🌍",
    title: "Дальше — больше возможностей",
    lead: "Больше направлений для поездок и новые способы делиться опытом.",
    points: ["🌍 Около 50 новых стран", "🏅 Достижения и уровни", "🎁 Бонусы за полезный опыт и отзывы"],
    highlight: "Ваш опыт — по желанию. Делиться впечатлениями — добровольно.",
    foot: "Планы на 2027. Развиваем поэтапно. Планы могут меняться.",
  },
];

function bars(index, total) {
  let html = "";
  for (let i = 0; i < total; i += 1) {
    html += `<span class="${i <= index ? "is-on" : ""}"></span>`;
  }
  return `<div class="ut-story-bars" aria-hidden="true">${html}</div>`;
}

function storyCard(story, index) {
  const points = (story.points || []).map((item) => `<div class="ut-story-point">${esc(item)}</div>`).join("");
  const highlights = (story.highlights || (story.highlight ? [story.highlight] : []))
    .map((item) => `<div class="ut-story-hot">${esc(item)}</div>`).join("");
  const badge = story.badge ? `<div class="ut-story-badge">${esc(story.badge)}</div>` : "";
  return `<section class="ut-story" style="background:${story.gradient}" data-story="${index + 1}">
    ${bars(index, STORY_COUNT)}
    <div class="ut-story-top"><span>🧭 Умный туризм</span><button type="button" data-shell="story-skip">Пропустить ✕</button></div>
    <div class="ut-story-art" aria-hidden="true"><span>${story.art}</span>${badge}</div>
    <h2>${esc(story.title)}</h2>
    <p>${esc(story.lead)}</p>
    <div class="ut-story-points">${points}${highlights}</div>
    <p class="ut-story-foot">${esc(story.foot || "")}</p>
    <button type="button" class="ut-story-next" data-shell="story-next">нажмите, чтобы листать</button>
    <button type="button" class="ut-story-prev" data-shell="story-prev" aria-label="Назад"></button>
  </section>`;
}

function finalCard(state) {
  const on = Boolean(state.storyConsent);
  return `<section class="ut-story ut-story-final" style="background:linear-gradient(160deg,#1f4f8a 0%,#3a5bff 52%,#6b4dff 100%)" data-story="final">
    ${bars(STORY_COUNT - 1, STORY_COUNT)}
    <div class="ut-story-top"><span>🧭 Умный туризм</span></div>
    <div class="ut-story-art" aria-hidden="true"><span>🧭</span></div>
    <h2>К поездке — с уверенностью</h2>
    <p>Полезные сведения уже рядом. Выберите, как начать знакомство.</p>
    <div class="ut-story-choice">
      <b>Ваш выбор</b>
      <button type="button" class="ut-story-check${on ? " is-on" : ""}" data-shell="story-consent" role="checkbox" aria-checked="${on ? "true" : "false"}">
        <span aria-hidden="true">${on ? "✓" : ""}</span>
        <span>Даю согласие на обработку персональных данных</span>
      </button>
      <button type="button" class="ut-story-doc" data-shell="story-doc" data-doc="consent">Текст согласия</button>
      <button type="button" class="ut-story-doc" data-shell="story-doc" data-doc="policy">Политика обработки персональных данных</button>
    </div>
    <p class="ut-story-note">Справочники доступны и без согласия. Для функций с личными данными запросим его отдельно.</p>
    <button type="button" class="ut-story-go${on ? "" : " is-off"}" data-shell="story-accept" ${on ? "" : "disabled"}>Продолжить с согласием</button>
    <button type="button" class="ut-story-ghost" data-shell="story-decline">Открыть без согласия</button>
  </section>`;
}

export function renderStories(state) {
  if (!Number.isInteger(state.stories)) return "";
  const index = Math.max(0, Math.min(STORY_COUNT - 1, state.stories));
  const card = index === STORY_COUNT - 1 ? finalCard(state) : storyCard(STORIES[index], index);
  return `<div class="ut-stories" data-slot="stories">${card}</div>`;
}
