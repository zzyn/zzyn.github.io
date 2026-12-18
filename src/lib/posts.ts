import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

const pad = (n: number) => String(n).padStart(2, '0');

/** Jekyll-compatible path: /YYYY/MM/DD/slug/ (keeps old links and Disqus threads working). */
export function postPath(post: Post) {
  const d = post.data.date;
  return `/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${post.id}/`;
}

/** Same string Jekyll used as `page.id`, used as the Disqus identifier. */
export const postDisqusId = (post: Post) => postPath(post).replace(/\/$/, '');

export async function getPosts() {
  const posts = await getCollection('posts', (p) => import.meta.env.DEV || !p.data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

const stripMarkdown = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Text before `<!-- more -->`, otherwise the first paragraph. */
export function excerpt(post: Post, max = 120) {
  const body = post.body ?? '';
  const head = body.includes('<!-- more -->')
    ? body.split('<!-- more -->')[0]
    : body.split(/\n\s*\n/).find((p) => stripMarkdown(p).length > 0) ?? '';
  const text = stripMarkdown(head);
  return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
}

/** ~500 characters per minute works for both Chinese and English text. */
export const readingMinutes = (post: Post) =>
  Math.max(1, Math.round(stripMarkdown(post.body ?? '').length / 500));

export const formatDate = (d: Date, long = false) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: long ? 'long' : 'short', day: 'numeric', timeZone: 'UTC' });

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[\s_]+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '');

/** Group posts by a list field (tags or categories), sorted by name. */
export function groupBy(posts: Post[], field: 'tags' | 'categories') {
  const map = new Map<string, Post[]>();
  for (const p of posts) for (const t of p.data[field]) map.set(t, [...(map.get(t) ?? []), p]);
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}
