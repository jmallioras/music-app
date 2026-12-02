/** Small DOM helpers shared by the interactive pages. */

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (html) el.innerHTML = html;
  return el;
}

export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

export interface ChipItem {
  t: string;
  v: string | number;
}

/** A row of single-choice chips. */
export function chipRow(items: ChipItem[], onPick: (v: string) => void, cls = ''): HTMLDivElement {
  const row = h('div', { class: 'row', role: 'group' });
  for (const it of items) {
    const c = h('button', { type: 'button', class: `chip ${cls}`.trim(), 'data-v': String(it.v) });
    c.textContent = it.t;
    c.addEventListener('click', () => {
      row.querySelectorAll('.chip').forEach((x) => x.classList.remove('sel'));
      c.classList.add('sel');
      onPick(String(it.v));
    });
    row.appendChild(c);
  }
  return row;
}

/** Lock a chip row and show the right answer (and the wrong pick). */
export function mark(row: HTMLElement, correct: string | number, chosen?: string | number) {
  row.querySelectorAll<HTMLButtonElement>('.chip').forEach((c) => {
    c.disabled = true;
    c.classList.remove('sel');
    if (c.dataset.v === String(correct)) c.classList.add('ok');
    else if (chosen !== undefined && c.dataset.v === String(chosen)) c.classList.add('no');
  });
}

export function button(text: string, cls = 'btn'): HTMLButtonElement {
  const b = h('button', { type: 'button', class: cls });
  b.textContent = text;
  return b;
}

export function staffBox(svg: string): HTMLDivElement {
  return h('div', { class: 'staff-scroll' }, svg);
}

/** Show/hide that also works on SVG elements (el.hidden does not). */
export function show(el: Element, on: boolean) {
  if (on) el.removeAttribute('hidden');
  else el.setAttribute('hidden', '');
}
