import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { midi } from '../src/lib/ear';
import { note } from '../src/lib/music';
import { ask, itemById, ITEMS, itemsMatching, intervalPair, SKILLS, taughtIn } from '../src/lib/questions';
import { renderStaff } from '../src/lib/staff';
import type { Level } from '../src/lib/progress-model';

/** Deterministic random numbers. */
const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** Every question an item can produce, by prompt + sub, over many seeds. */
function sample(id: string, lv: Level = 3, n = 400) {
  return Array.from({ length: n }, (_, i) => ask(itemById(id)!, lv, seeded(i * 7919 + 1)));
}
const find = (id: string, prompt: string) => {
  const q = sample(id).find((x) => x.prompt.includes(prompt));
  if (!q) throw new Error(`No question "${prompt}" for ${id}`);
  return q;
};

describe('question bank', () => {
  it('has unique ids and items on every level of every skill', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const s of SKILLS) for (const lv of [1, 2, 3]) expect(ITEMS.some((i) => i.skill === s.id && i.level === lv), `${s.id} ${lv}`).toBe(true);
  });

  it('always offers the answer once, among distinct options, with drawable staffs', () => {
    for (const item of ITEMS) {
      for (const lv of [1, 2, 3] as Level[]) {
        for (const q of sample(item.id, lv, 60)) {
          const vs = q.options.map((o) => o.v);
          if (q.press) {
            expect(vs).toEqual([]);
            expect(new Set(q.press.pcs).size).toBe(q.press.pcs.length);
            continue;
          }
          expect(vs.filter((v) => v === q.answer), `${item.id} ${q.prompt} ${vs}`).toHaveLength(1);
          expect(new Set(vs).size).toBe(vs.length);
          expect(new Set(q.options.map((o) => o.t)).size).toBe(vs.length);
          expect(vs.length, `${item.id} ${q.prompt}`).toBeGreaterThanOrEqual(3);
          expect(`${q.prompt}${q.sub}${q.explain}${q.options.map((o) => o.t)}`.replace('undefined', ''), item.id).not.toMatch(/undefined|NaN/);
          for (const s of [q.staff, q.after]) if (s) expect(renderStaff(s)).toContain('<svg');
        }
      }
    }
  });

  it('level 1 intervals use natural notes only', () => {
    for (let i = 0; i < 200; i++) {
      const { lo, hi } = intervalPair('3M', 1, seeded(i));
      expect([lo.a, hi.a]).toEqual([0, 0]);
    }
  });
});

describe('answers', () => {
  it('names intervals by letters and semitones', () => {
    // Μι–Φα is a minor second.
    const q = sample('iv:2m').find((x) => x.sub === 'Μι → Φα')!;
    expect(q.answer).toBe('2η μικρή');
  });
  it('knows key signatures', () => {
    expect(find('keys:-5', 'Πόσες').prompt).toContain('Ρε♭ μείζονα');
    expect(find('keys:-5', 'Πόσες').answer).toBe('5♭');
    expect(find('keys:2', 'Ποια μείζονα').answer).toBe('Ρε μείζονα');
  });
  it('knows diatonic chords and their function', () => {
    expect(find('deg:iii', 'Τι βαθμίδα είναι η Em7 στη Ντο').answer).toBe('iii');
    expect(find('deg:ii', 'η ii στη Σολ').answer).toBe('Am7');
    const fn = Object.fromEntries(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'].map((d) => [d, sample(`fn:${d}`).map((q) => q.answer)]));
    for (const d of ['I', 'iii', 'vi']) expect(new Set(fn[d])).toEqual(new Set(['τονική']));
    for (const d of ['ii', 'IV']) expect(new Set(fn[d])).toEqual(new Set(['υποδεσπόζουσα']));
    for (const d of ['V', 'vii']) expect(new Set(fn[d])).toEqual(new Set(['δεσπόζουσα']));
  });
  it('knows guide tones and voice leading', () => {
    expect(find('gt:dom7', 'της F7').answer).toBe('Λα + Μι♭');
    expect(find('gt:iiVI', 'στη Ντο').answer).toBe('Dm7 → G7 → Cmaj7');
    expect(find('gt:falls', 'G7 → Cmaj7').answer).toBe('Φα');
    expect(find('gt:stays', 'G7 → Cmaj7').answer).toBe('Σι');
    expect(find('gt:falls', 'Dm7 → G7').answer).toBe('Ντο');
    expect(find('gt:next', 'στην Cmaj7').answer).toBe('C♯m7');
    // Autumn Leaves: G minor.
    expect(find('gt:minii', 'στη Σολ ελάσσονα').answer).toBe('Aø7');
    expect(find('gt:lead', 'στη Σολ ελάσσονα').answer).toBe('Φα♯');
  });
  it('knows relative scales, pentatonic and blues', () => {
    expect(find('sc:relmin', 'Μι♭ μείζονας').answer).toBe('Ντο ελάσσονα');
    expect(find('sc:relmaj', 'Μι ελάσσονας').answer).toBe('Σολ μείζονα');
    expect(find('sc:penta', 'Λα ελάσσονα').answer).toBe('Σι και Φα');
    expect(find('sc:blue', 'Λα ελάσσονα').answer).toBe('Μι♭');
    expect(find('sc:majpenta', 'Ντο μείζονα').answer).toBe('Φα και Σι');
    expect(find('sc:majblue', 'Σολ μείζονα').answer).toBe('Σι♭');
    expect(find('sc:avoid', 'Ντο μείζονα').answer).toBe('Φα');
    expect(find('sc:majblues', 'Ντο μείζονα').answer).toBe('Λα ελάσσονα blues');
  });
  it('finds the beat with no new attack', () => {
    for (const q of sample('rh:hold')) expect(q.rhythm!.findIndex((b) => b.startsWith('─')) + 1).toBe(+q.answer);
  });
  it('reads notes on both clefs', () => {
    expect(ask(itemById('note:treble:E4')!, 1).answer).toBe('Μι');
    expect(ask(itemById('note:bass:G2')!, 1).answer).toBe('Σολ');
    expect(note(2, 0, 4)).toBeTruthy();
  });
  it('plays what it asks', () => {
    for (const q of sample('ear:7', 1, 30)) expect(q.sound![1][0] / q.sound![0][0]).toBeCloseTo(2 ** (7 / 12), 5);
  });
});

describe('help', () => {
  it('hints without giving the answer, and explains the way to it', () => {
    for (const item of ITEMS)
      for (const lv of [1, 2, 3] as Level[])
        for (const q of sample(item.id, lv, 60)) {
          const where = `${item.id}: ${q.prompt} | ${q.hint} | ${q.answer}`;
          expect(q.hint.length, where).toBeGreaterThan(20);
          // These name every option, or list the notes of the staff by design.
          if (!/^(fn|note|rh|deg|iv):/.test(item.id) && !q.prompt.startsWith('Ποιος τρόπος') && !q.prompt.startsWith('Τι είδος')) {
            const words = ` ${q.hint.replace(/[.,:;()]/g, ' ')} `;
            expect(words.includes(` ${q.answer} `), where).toBe(false);
          }
          const way = (q.steps ?? [q.explain]).join(' ');
          expect(way, where).not.toMatch(/undefined|NaN/);
          if (item.skill === 'deg' || item.skill === 'ch') expect(way + q.explain, where).toContain(q.answer);
          for (const p of q.piano ?? []) for (const n of [...p.show, ...p.play.flat()]) {
            expect(Math.abs(n.a), where).toBeLessThanOrEqual(2);
            expect(midi(n)).toBeGreaterThan(35);
            expect(midi(n)).toBeLessThan(97);
          }
          if (item.skill !== 'rh') expect(q.piano, where).toBeTruthy();
        }
  });
  it('counts semitones to the note you hear', () => {
    for (const q of sample('ear:3', 3, 60)) {
      expect(q.hintSound).toHaveLength(4);
      const heard = q.sound!.flat();
      expect(q.hintSound![0][0]).toBeCloseTo(heard[0], 4);
      expect(q.hintSound![3][0]).toBeCloseTo(heard[1], 4);
    }
  });
  it('points every item to an existing heading', () => {
    const file = (href: string) => {
      const [, kind, name] = href.split('/');
      return new URL(kind === 'mini' ? `../src/content/minis/${name}.md` : `../src/content/lessons/${name.padStart(2, '0')}.md`, import.meta.url);
    };
    const slug = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replaceAll(' ', '-');
    for (const item of ITEMS.filter((i) => i.skill !== 'note')) {
      const ref = taughtIn(item.id)!;
      const md = readFileSync(file(ref.href), 'utf8');
      const ids = [...md.matchAll(/^###? (.+)$/gm)].map((m) => slug(m[1]));
      expect(ids, item.id).toContain(ref.id);
    }
  });
});

describe('played answers', () => {
  const press = (id: string, prompt: string) => {
    const q = sample(id).find((x) => x.press && x.prompt.includes(prompt));
    if (!q) throw new Error(`No played "${prompt}"`);
    return { ...q.press!, pcs: [...q.press!.pcs].sort((a, b) => a - b) };
  };
  it('asks for the right keys', () => {
    expect(press('ch:m7', 'την Dm7').pcs).toEqual([0, 2, 5, 9]);
    expect(press('gt:dom7', 'της F7').pcs).toEqual([3, 9]);
    expect(press('deg:V', 'στη Ντο').pcs).toEqual([2, 5, 7, 11]);
    expect(press('iv:3m', 'από το Λα').pcs).toEqual([0]);
  });
  it('moves the right voice at V → I', () => {
    const q = sample('gt:falls').find((x) => x.prompt.startsWith('G7'))!;
    expect(q.piano!.map((p) => p.show.map((n) => midi(n) % 12))).toEqual([[11, 5], [11, 4]]);
  });
});

describe('lesson practice', () => {
  it('every lesson names existing items', () => {
    const dir = new URL('../src/content/lessons/', import.meta.url);
    for (const f of readdirSync(dir)) {
      const m = /^practice: \[(.*)\]$/m.exec(readFileSync(new URL(f, dir), 'utf8'));
      expect(m, `${f} has no practice`).toBeTruthy();
      for (const t of m![1].split(',').map((x) => x.trim().replaceAll('"', ''))) expect(itemsMatching([t]).length, `${f}: ${t}`).toBeGreaterThan(0);
    }
  });
});
