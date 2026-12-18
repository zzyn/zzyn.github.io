import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Posts are edited either by hand or through Keystatic (/keystatic in `npm run dev`).
const list = z.preprocess(
  (v) => (typeof v === 'string' ? v.split(/\s+/).filter(Boolean) : v ?? []),
  z.array(z.string()),
);

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdoc}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    tags: list,
    categories: list,
    draft: z.boolean().default(false),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.{md,mdoc}', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
  }),
});

export const collections = { posts, pages };
