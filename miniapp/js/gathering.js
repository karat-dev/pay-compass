/** One calm card when a section has no lines to show. No status dot. */

export const GATHERING_TEXT = "Собираем данные по этому городу — добавим, как только сверим";

export function gatheringCard() {
  return `<p class="ut-gather">${GATHERING_TEXT}</p>`;
}
