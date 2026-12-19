// Plain-text knowledge base for the chat worker: everything public on the site,
// rebuilt on every deploy. The worker fetches this and uses it as the AI's context.
import type { APIRoute } from 'astro';
import { getBooks, type Book } from '../../lib/douban';
import {
  getProfile, getAbout, getAboutZh, getSocials, getProjects, getWritings, getJourney, getTravel, getRecs, writingHref, plainText,
} from '../../lib/content';
import { site } from '../../site.config';

export const GET: APIRoute = async () => {
  const aboutZh = await getAboutZh();
  const [profile, about, socials, projects, writings, journey, recs] = await Promise.all([
    getProfile(), getAbout(), getSocials(), getProjects(), getWritings(), getJourney(), getRecs(),
  ]);
  const abs = (href: string) => (href.startsWith('/') ? new URL(href, site.url).href : href);
  const out: string[] = [];
  const section = (title: string, lines: string[]) => {
    out.push(`## ${title}`, ...(lines.length ? lines : ['(nothing listed yet)']), '');
  };

  out.push(`# ${profile.name.en}${profile.name.zh && profile.name.zh !== profile.name.en ? ` (${profile.name.zh})` : ''}`, '');
  out.push(`Website: ${site.url}`, `Tagline: ${profile.tagline.en} / ${profile.tagline.zh}`, `Bio: ${profile.bio.en} / ${profile.bio.zh}`, '');
  section('About (from the About page)', [plainText(about.body ?? '')]);
  if (aboutZh?.body) section('About, in Chinese (关于页中文版)', [plainText(aboutZh.body)]);
  if (profile.aiNotes.trim()) section('Notes from Zack', [profile.aiNotes.trim()]);
  section('Socials', socials.map((l) => `- ${l.platform}: ${l.handle}${l.url ? ` (${l.url})` : ''}`));
  section('Projects', projects.map((p) =>
    `- ${p.data.name}${p.data.year ? ` (${p.data.year})` : ''}: ${p.data.description || 'no description yet'}${p.data.tags.length ? ` [${p.data.tags.join(', ')}]` : ''}${p.data.url ? ` — ${p.data.url}` : ''}`));
  section('Journey', journey.map((j) => `- ${j.data.start}–${j.data.end || 'now'}: ${j.data.role ? `${j.data.role} at ` : ''}${j.data.title}${j.data.city.en ? `, ${j.data.city.en}` : ''}.${j.data.description ? ` ${j.data.description}` : ''}`));
  const trips = await getTravel();
  section('Travel (places I have been)', trips.map((t) => `- ${t.data.home ? '[hometown] ' : ''}${t.data.place}${t.data.placeZh ? ` (${t.data.placeZh})` : ''}${t.data.country.en ? `, ${t.data.country.en}` : ''} — ${t.data.home ? 'hometown' : t.data.start.toISOString().slice(0, 7)}${t.data.note.en || t.data.note.zh ? `: ${t.data.note.en || t.data.note.zh}` : ''}`));
  section('Recommended videos', [...recs.youtube, ...recs.bilibili].map((r) =>
    `- [${r.data.category}] ${r.data.title}${r.data.by ? ` by ${r.data.by}` : ''}${r.data.note ? `: ${r.data.note}` : ''}${r.data.url ? ` — ${r.data.url}` : ''}`));
  const shelf = getBooks();
  const bookLine = (b: Book) => `- ${b.title}${b.author ? ` — ${b.author}` : ''}${b.stars ? ` (${b.stars}/5)` : ''}${b.comment ? `: ${b.comment}` : ''} <${b.url}>`;
  section('Books I am reading (Douban)', shelf.doing.slice(0, 40).map(bookLine));
  section('Books I have read (Douban)', shelf.done.slice(0, 80).map(bookLine));
  section('Books I want to read (Douban)', shelf.mark.slice(0, 40).map(bookLine));
  section('Writings', writings.map((w) => {
    const head = `### ${w.data.title} (${w.data.date.toISOString().slice(0, 10)}) — ${abs(writingHref(w))}`;
    const body = w.data.url ? w.data.summary : plainText(w.body ?? '').slice(0, 6000);
    return `${head}\n${body}\n`;
  }));

  return new Response(out.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
