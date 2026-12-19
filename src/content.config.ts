import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// optional: which row of the asks page's materials map an entry sits in (else guessed)
const topic = z.enum(['ai', 'eng', 'biz', 'dao', 'mind', 'hist', 'other']).nullish().transform((v) => v ?? undefined);

// Everything here is edited through Keystatic (keystatic.config.ts) or by hand.
const base = './src/content';
const bilingual = z.object({ en: z.string().default(''), zh: z.string().default('') });

const profile = defineCollection({
  loader: glob({ pattern: 'profile.yaml', base }),
  schema: z.object({
    name: bilingual,
    tagline: bilingual,
    bio: bilingual,
    aiNotes: z.string().default(''),
  }),
});

const socials = defineCollection({
  loader: glob({ pattern: 'socials.yaml', base }),
  schema: z.object({
    links: z.array(z.object({
      platform: z.string(),
      handle: z.string().default(''),
      url: z.string().nullish().transform((v) => v ?? ''), // empty for IDs with no web link, e.g. WeChat
    })).default([]),
  }),
});

const chat = defineCollection({
  loader: glob({ pattern: 'chat.yaml', base }),
  schema: z.object({
    greeting: bilingual,
    suggestions: z.array(z.string()).default([]),
    suggestionsZh: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: `${base}/projects` }),
  schema: z.object({
    name: z.string(),
    description: z.string().default(''),
    url: z.string().default(''),
    tags: z.array(z.string()).default([]),
    year: z.number().optional(),
    order: z.number().default(100),
    topic,
  }),
});

const writings = defineCollection({
  loader: glob({ pattern: '*.{md,mdoc}', base: `${base}/writings` }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string().default(''),
    url: z.string().default(''), // external article; leave empty to publish here
    source: z.string().default(''),
    draft: z.boolean().default(false),
    topic,
  }),
});

const journey = defineCollection({
  loader: glob({ pattern: '*.yaml', base: `${base}/journey` }),
  schema: z.object({
    title: z.string(), // organisation
    role: z.string().default(''),
    city: bilingual.default({ en: '', zh: '' }),
    start: z.number().default(0), // year
    end: z.number().nullish().transform((v) => v ?? 0), // year; 0 = present
    description: z.string().default(''),
    topic,
  }),
});

// places I've travelled to: the 旅行 tab on the journey page (map + list)
const travel = defineCollection({
  loader: glob({ pattern: '*.yaml', base: `${base}/travel` }),
  schema: z.object({
    place: z.string(), // e.g. "Kyoto"
    placeZh: z.string().default(''),
    country: bilingual.default({ en: '', zh: '' }),
    start: z.coerce.date(),
    end: z.coerce.date().nullish(),
    note: bilingual.default({ en: '', zh: '' }),
    lat: z.number().nullish(),
    lon: z.number().nullish(),
    photos: z.array(z.object({ src: z.string().nullish(), alt: z.string().default('') })).default([]),
    home: z.boolean().default(false), // hometown: shown as 老家 instead of a year, listed last
  }),
});

const recs = defineCollection({
  loader: glob({ pattern: '*.yaml', base: `${base}/recs` }),
  schema: z.object({
    title: z.string(),
    category: z.enum(['youtube', 'bilibili']).default('youtube'),
    by: z.string().default(''),
    note: z.string().default(''),
    url: z.string().nullish().transform((v) => v ?? ''),
    date: z.coerce.date().nullish(),
    topic,
  }),
});

const about = defineCollection({
  loader: glob({ pattern: 'about.{md,mdoc}', base }),
  schema: z.object({ headline: bilingual.default({ en: '', zh: '' }) }),
});

// the About page body in Chinese (the headline lives in about.md)
const aboutZh = defineCollection({
  loader: glob({ pattern: 'about-zh.{md,mdoc}', base }),
  schema: z.object({}),
});

export const collections = { profile, socials, chat, about, aboutZh, projects, writings, journey, travel, recs };
