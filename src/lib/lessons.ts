import { getCollection, type CollectionEntry } from 'astro:content';

export type Lesson = CollectionEntry<'lessons'>;

export async function getLessons(): Promise<Lesson[]> {
  const all = await getCollection('lessons');
  return all.sort((a, b) => a.data.number - b.data.number);
}

const fmt = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtShort = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const formatDate = (d: Date) => fmt.format(d);
export const formatDateShort = (d: Date) => fmtShort.format(d);
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** The lesson's one-sentence summary: its first paragraph, as plain text. */
export function summary(l: Lesson): string {
  const first = (l.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !p.startsWith('#') && !p.startsWith('```')) ?? '';
  return first
    .replace(/\*\*|__|`/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ');
}
