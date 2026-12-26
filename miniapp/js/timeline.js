/** Vertical step timeline for practical instructions. Theme colors come from CSS variables. */

import { esc } from "./ui.js";

export function renderTimeline(steps, options = {}) {
  const list = Array.isArray(steps) ? steps.filter((step) => step && (step.title || step.html)) : [];
  if (!list.length) return "";
  const slot = options.slot ? ` data-slot="${esc(options.slot)}"` : "";
  const items = list.map((step, index) => {
    const mark = step.mark != null ? String(step.mark) : String(index + 1);
    const title = step.html ? step.html : `<b>${esc(step.title || "")}</b>`;
    const note = step.note ? `<p class="ut-timeline-note">${step.noteHtml ? step.note : esc(step.note)}</p>` : "";
    const extra = step.extra || "";
    const current = step.current ? " is-current" : "";
    const done = step.done ? " is-done" : "";
    return `<li class="ut-timeline-step${current}${done}">
      <span class="ut-timeline-mark" aria-hidden="true">${esc(mark)}</span>
      <div class="ut-timeline-copy">${title}${note}${extra}</div>
    </li>`;
  }).join("");
  return `<ol class="ut-timeline"${slot}>${items}</ol>`;
}
