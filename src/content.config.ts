import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const lessons = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/lessons' }),
  schema: z.object({
    number: z.number().int().positive(),
    title: z.string(),
    date: z.coerce.date(),
    /** What «Εξάσκησε αυτό» asks: skills or items of src/lib/questions.ts. */
    practice: z.array(z.string()).optional(),
  }),
});

/** Short lessons for the topics of the jazz path that the lessons have not reached (src/lib/path.ts). */
const minis = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/minis' }),
  schema: z.object({
    order: z.number().int().positive(),
    title: z.string(),
    /** Its topic in src/lib/jazz-questions.ts. */
    skill: z.string(),
  }),
});

export const collections = { lessons, minis };
