/** One calm card when a section has no lines to show. No status dot. */

export const GATHERING_TEXT = "Собираем данные по этому городу — добавим, как только сверим";
export const GATHERING_COUNTRY_TEXT = "Собираем данные по этой стране — добавим, как только сверим";

export function gatheringCard() {
  return `<p class="ut-gather">${GATHERING_TEXT}</p>`;
}

export function gatheringCountryCard() {
  return `<p class="ut-gather">${GATHERING_COUNTRY_TEXT}</p>`;
}
