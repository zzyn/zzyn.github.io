// Everything the AI can cite, in one list: Douban books, journey, projects, writings and
// recommended videos. Built at build time; published as /ai/materials.json (for the worker's
// search index) and drawn as the materials map on the asks page. A new section joins by
// adding one adapter below.
import { getCollection } from 'astro:content';
import { getBooks } from './douban';
import { getJourney, getProjects, getWritings, writingHref } from './content';
import { classify, type TopicId } from './topics';
import { site } from '../site.config';
import overrides from '../data/topics.json';

export type MaterialType = 'book' | 'journey' | 'project' | 'writing' | 'video';
export type Material = {
  id: string; // b:<douban id>, j:<slug>, p:<slug>, w:<slug>, v:<slug>
  type: MaterialType;
  title: string;
  by: string; // author, organisation, channel…
  date: string; // YYYY-MM-DD
  topic: TopicId;
  url: string; // absolute; unique per material, so a cited link maps back to it
  note: string; // a short description, for search
  shelf?: 'doing' | 'done' | 'mark';
  stars?: number;
};

const abs = (href: string) => new URL(href, site.url).href;
const pick = (id: string, given: string | undefined, title: string, body: string): TopicId =>
  ((overrides as Record<string, string>)[id] as TopicId) || (given as TopicId) || classify(title, body);

export async function getMaterials(): Promise<Material[]> {
  const out: Material[] = [];

  const shelf = getBooks();
  for (const b of [...shelf.doing, ...shelf.done, ...shelf.mark]) {
    const id = `b:${b.id}`;
    out.push({ id, type: 'book', title: b.title, by: b.author, date: b.date, topic: pick(id, undefined, b.title, `${b.intro} ${b.comment}`), url: b.url, note: [b.comment, b.intro].filter(Boolean).join(' — '), shelf: b.shelf, stars: b.stars || undefined });
  }

  // a career entry is engineering unless told otherwise
  for (const j of await getJourney()) {
    const id = `j:${j.id}`;
    out.push({ id, type: 'journey', title: j.data.role ? `${j.data.role} at ${j.data.title}` : j.data.title, by: j.data.title, date: `${j.data.start}-01-01`, topic: ((overrides as Record<string, string>)[id] as TopicId) || (j.data.topic as TopicId) || 'eng', url: abs(`/journey/#j-${j.id}`), note: `${j.data.start}–${j.data.end || 'now'}, ${j.data.city.en}. ${j.data.description}`.trim() });
  }

  for (const p of await getProjects()) {
    const id = `p:${p.id}`;
    out.push({ id, type: 'project', title: p.data.name, by: 'Zack Zou', date: `${p.data.year ?? new Date().getFullYear()}-06-01`, topic: pick(id, p.data.topic, p.data.name, `${p.data.description} ${p.data.tags.join(' ')}`), url: p.data.url || abs(`/projects/#p-${p.id}`), note: `${p.data.description} (${p.data.tags.join(', ')})` });
  }

  for (const w of await getWritings()) {
    const id = `w:${w.id}`;
    out.push({ id, type: 'writing', title: w.data.title, by: 'Zack Zou', date: w.data.date.toISOString().slice(0, 10), topic: pick(id, w.data.topic, w.data.title, w.data.summary), url: abs(writingHref(w)), note: w.data.summary });
  }

  for (const v of await getCollection('recs')) {
    const id = `v:${v.id}`;
    out.push({ id, type: 'video', title: v.data.title, by: v.data.by, date: (v.data.date ?? new Date()).toISOString().slice(0, 10), topic: pick(id, v.data.topic, v.data.title, v.data.note), url: v.data.url, note: v.data.note });
  }

  return out.sort((a, b) => a.date.localeCompare(b.date));
}
