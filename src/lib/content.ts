import { getCollection, getEntry } from 'astro:content';

export async function getProfile() {
  return (await getEntry('profile', 'profile'))!.data;
}
export async function getSocials() {
  return (await getEntry('socials', 'socials'))?.data.links ?? [];
}
export async function getAbout() {
  return (await getEntry('about', 'about'))!;
}
export async function getAboutZh() {
  return getEntry('aboutZh', 'about-zh');
}
export async function getChat() {
  return (await getEntry('chat', 'chat'))!.data;
}

export async function getTakes() {
  const items = await getCollection('takes');
  return items.sort((a, b) => (b.data.date?.valueOf() ?? 0) - (a.data.date?.valueOf() ?? 0));
}
export async function getProjects() {
  const items = await getCollection('projects');
  return items.sort((a, b) => a.data.order - b.data.order || (b.data.year ?? 0) - (a.data.year ?? 0));
}
export async function getWritings() {
  const items = await getCollection('writings', (w) => import.meta.env.DEV || !w.data.draft);
  return items.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
export async function getJourney() {
  const items = await getCollection('journey');
  return items.sort((a, b) => b.data.start - a.data.start || (b.data.end || 1e4) - (a.data.end || 1e4));
}
export async function getRecs() {
  const items = await getCollection('recs');
  const order = ['books', 'tools', 'podcasts', 'films', 'music', 'other'];
  const groups = new Map<string, typeof items>();
  for (const r of items.sort((a, b) => a.data.title.localeCompare(b.data.title))) {
    groups.set(r.data.category, [...(groups.get(r.data.category) ?? []), r]);
  }
  return [...groups.entries()].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}

/** Where a writing lives: its external link, or its page on this site. */
export const writingHref = (w: { id: string; data: { url: string } }) => w.data.url || `/writings/${w.id}/`;

const plain = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text, url) => (url.startsWith('mailto:') ? `${text} (${url.slice(7)})` : `${text} (${url})`))
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
export const readingMinutes = (body = '') => Math.max(1, Math.round(plain(body).length / 500));
export const plainText = plain;
