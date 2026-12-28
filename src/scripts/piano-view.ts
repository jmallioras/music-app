/** Keyboards on the page: one that shows and plays an answer, one to answer on. */
import { playSequence, stopAudio } from '../lib/audio';
import { isBlack, keyNames, partsRange, renderPiano, toData, type PianoData, type PianoPart } from '../lib/piano';
import { semitones, type Note } from '../lib/music';
import { button, h } from './ui';

export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Light keys: `show` softly, `on` strongly. */
export function light(piano: Element, show: number[], on: number[] = []) {
  piano.querySelectorAll<HTMLElement>('.pk').forEach((k) => {
    const m = Number(k.dataset.m);
    k.classList.toggle('in', show.includes(m));
    k.classList.toggle('on', on.includes(m));
  });
}

/** Keyboard + «Άκου». Each group lights up as it sounds. */
export function pianoPanel(parts: PianoPart[], opts: { gap?: number } = {}): HTMLElement {
  const [from, to] = partsRange(parts);
  // Names need room: more than two octaves is too narrow for them.
  return player(toData(parts), renderPiano({ range: [from, to], names: to - from <= 24 ? keyNames(parts) : {} }), opts);
}

export function player(data: PianoData[], html: string, { gap }: { gap?: number } = {}): HTMLElement {
  const box = h('div', { class: 'pianobox' }, html);
  const piano = box.querySelector('.piano')!;
  const btn = button('▶ Άκου', 'btn ghost small');
  box.appendChild(btn);
  const idle = () => {
    btn.textContent = '▶ Άκου';
    light(piano, data[0].show);
  };
  idle();
  const steps = data.flatMap((d) => d.play.map((g) => ({ show: d.show, on: g })));
  // Chords need longer than single notes.
  const chords = data.length > 1 && data.every((d) => d.play.length === 1);
  let playing = false;
  btn.addEventListener('click', async () => {
    if (playing) {
      stopAudio();
      return;
    }
    playing = true;
    btn.textContent = '■ Σταμάτα';
    try {
      await playSequence(steps.map((s) => s.on.map(hz)), { gap: gap ?? (chords ? 1.3 : 0.45), dur: chords ? 1.3 : 0.9, onStep: (i) => playing && light(piano, steps[i].show, steps[i].on) });
    } catch {}
    playing = false;
    idle();
  });
  return box;
}

const pc = (m: number) => ((m % 12) + 12) % 12;

export interface PressBoard {
  el: HTMLElement;
  /** Lock the keys and show which were right. */
  reveal(): boolean;
}

/** A keyboard to answer on. Any octave counts; `onChange` hears how many keys are chosen. */
export function pressBoard(q: { pcs: number[]; from: Note; fixed?: Note }, { names, silent, onChange }: { names: boolean; silent: () => boolean; onChange: (chosen: number) => void }): PressBoard {
  const root = semitones(q.from) + 12;
  const lo = isBlack(root) ? root - 1 : root;
  const hi = isBlack(root + 12) ? root + 13 : root + 12;
  const labels: Record<number, string> = {};
  if (names) for (let m = lo; m <= hi; m++) if (!isBlack(m)) labels[m] = ['Ντο', '', 'Ρε', '', 'Μι', 'Φα', '', 'Σολ', '', 'Λα', '', 'Σι'][pc(m)];
  const el = h('div', { class: 'pianobox' }, renderPiano({ range: [lo, hi], names: labels, input: true }));
  const keys = [...el.querySelectorAll<HTMLButtonElement>('.pk')];
  const fixed = q.fixed ? semitones(q.fixed) + 12 : undefined;
  const chosen = new Set<number>();
  for (const k of keys) {
    const m = Number(k.dataset.m);
    if (m === fixed) k.classList.add('fixed');
    k.addEventListener('click', () => {
      if (!silent()) void playSequence([[hz(m)]], { dur: 0.7 }).catch(() => {});
      if (m === fixed) return;
      if (chosen.has(m)) chosen.delete(m);
      else chosen.add(m);
      k.classList.toggle('sel', chosen.has(m));
      k.setAttribute('aria-pressed', String(chosen.has(m)));
      onChange(chosen.size);
    });
  }
  return {
    el,
    reveal() {
      const got = new Set([...chosen].map(pc));
      const ok = chosen.size === q.pcs.length && q.pcs.every((p) => got.has(p));
      for (const k of keys) {
        const m = Number(k.dataset.m);
        k.disabled = true;
        k.classList.remove('sel');
        if (chosen.has(m)) k.classList.add(q.pcs.includes(pc(m)) ? 'ok' : 'no');
      }
      return ok;
    },
  };
}

