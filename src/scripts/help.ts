/** «Βοήθεια» before answering, and the way to the answer after a mistake. */
import { playSequence } from '../lib/audio';
import { taughtIn } from '../lib/questions';
import { button, h } from './ui';

export interface Help {
  el: HTMLElement;
  used(): boolean;
  /** Answered: no more hints. */
  close(): void;
}

export function helpBox(hint: string, sound?: number[][]): Help {
  let used = false;
  const el = h('div', { class: 'help' });
  const b = button('Βοήθεια', 'link-btn');
  const text = h('div', { class: 'help-text', 'aria-live': 'polite' });
  text.hidden = true;
  b.addEventListener('click', () => {
    used = true;
    b.hidden = true;
    text.hidden = false;
    text.textContent = hint;
    if (sound) {
      const s = button('▶ Άκου τα ημιτόνια', 'btn ghost small');
      const play = () => void playSequence(sound, { gap: 0.5, dur: 0.5 }).catch(() => {});
      s.addEventListener('click', play);
      text.appendChild(s);
      play();
    }
  });
  el.append(b, text);
  return { el, used: () => used, close: () => (el.hidden = true) };
}

/** Steps as a numbered list; a single sentence stays a sentence. */
export const stepsHtml = (steps: string[]) => (steps.length > 1 ? `<ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>` : steps.join(''));

/** Link to the paragraph of the lesson that teaches the item. */
export function lessonLink(itemId: string, back = false): HTMLElement | undefined {
  const ref = taughtIn(itemId);
  if (!ref) return undefined;
  const a = h('a', { class: 'lesson-link', href: `/lessons/${ref.n}/${back ? '?back=1' : ''}#${encodeURIComponent(ref.id)}` });
  a.textContent = `Δες το στο μάθημα ${ref.n} ›`;
  return a;
}
