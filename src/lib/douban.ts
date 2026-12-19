// The Douban book shelf, synced daily into src/data/douban/{doing,done,mark}/book.json by
// .github/workflows/douban.yml (lizheming/doumark-action). Read at build time; a book that
// moved between shelves keeps only its latest mark.
import fs from 'node:fs';
import path from 'node:path';

export type Shelf = 'doing' | 'done' | 'mark';
export type Book = {
  id: string;
  title: string;
  author: string;
  cover: string;
  url: string;
  stars: number; // my rating, 0–5
  comment: string;
  date: string; // YYYY-MM-DD, when marked
  intro: string;
  shelf: Shelf;
};

type Raw = {
  status?: string;
  comment?: string;
  create_time?: string;
  rating?: { star_count?: number; value?: number } | null;
  subject?: { id?: string | number; title?: string; url?: string; cover_url?: string; card_subtitle?: string; author?: string[]; intro?: string; pic?: { normal?: string } };
};

/** "【美】Andrew G. Barto（安德鲁·巴图） 著" → "Andrew G. Barto"; at most two names */
function cleanAuthor(names: string[]): string {
  const clean = names
    .map((n) => n.replace(/[【\[（(][^】\]）)]*[】\]）)]/g, '').replace(/\s*(编著|主编|著|编|译|等)\s*$/, '').trim())
    .filter(Boolean);
  return clean.slice(0, 2).join('、') + (clean.length > 2 ? ' 等' : '');
}

const SHELVES: Shelf[] = ['doing', 'done', 'mark'];
const dir = path.resolve('src/data/douban');

function read(shelf: Shelf): Raw[] {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, shelf, 'book.json'), 'utf-8'));
  } catch {
    return [];
  }
}

export function getBooks(): Record<Shelf, Book[]> {
  const latest = new Map<string, Book>();
  for (const shelf of SHELVES) {
    for (const r of read(shelf)) {
      const s = r.subject;
      if (!s?.id || !s.title) continue;
      const book: Book = {
        id: String(s.id),
        title: s.title,
        author: cleanAuthor(s.author?.length ? s.author : [(s.card_subtitle ?? '').split(' / ')[0]]),
        // Douban refuses covers shown on other sites; doumark's proxy serves them instead
        cover: s.cover_url && !/doubanio\.com/.test(s.cover_url) ? s.cover_url : `https://dou-img.imnerd.org/book/${s.id}.jpg`,
        url: s.url || `https://book.douban.com/subject/${s.id}/`,
        stars: r.rating?.star_count ?? r.rating?.value ?? 0,
        comment: r.comment ?? '',
        date: (r.create_time ?? '').slice(0, 10),
        intro: s.intro ?? '',
        shelf,
      };
      const prev = latest.get(book.id);
      if (!prev || book.date > prev.date) latest.set(book.id, book);
    }
  }
  const out: Record<Shelf, Book[]> = { doing: [], done: [], mark: [] };
  for (const b of latest.values()) out[b.shelf].push(b);
  for (const s of SHELVES) out[s].sort((a, b) => b.date.localeCompare(a.date));
  return out;
}
