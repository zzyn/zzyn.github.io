// The materials the asks page can cite (books, journey, projects, writings, videos), read
// from SITE_URL/ai/materials.json. Kept searchable two ways:
//   - Vectorize: an embedding per material (bge-m3, multilingual), refreshed by `reindex`,
//     which the worker's cron runs every hour; only new or changed materials are embedded
//     (a content hash per id is kept in D1), at most MAX_PER_RUN per run.
//   - keywords: a plain scored match over the cached list, used alongside the vectors and
//     on its own if the index is empty or unavailable.

export type Material = {
  id: string;
  type: 'book' | 'journey' | 'project' | 'writing' | 'video';
  title: string;
  by: string;
  date: string;
  topic: string;
  url: string;
  note: string;
  shelf?: 'doing' | 'done' | 'mark';
  stars?: number;
};

interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
}
export interface D1 {
  prepare(sql: string): D1Stmt;
  exec(sql: string): Promise<unknown>;
  batch(stmts: D1Stmt[]): Promise<unknown>;
}
export interface VectorIndex {
  upsert(vectors: { id: string; values: number[]; metadata?: Record<string, string> }[]): Promise<unknown>;
  deleteByIds(ids: string[]): Promise<unknown>;
  query(vector: number[], opts: { topK: number }): Promise<{ matches: { id: string; score: number }[] }>;
}
type AI = { run(model: string, input: Record<string, unknown>): Promise<unknown> };

export const EMBED_MODEL = '@cf/baai/bge-m3';
const MAX_PER_RUN = 400; // keeps each run well inside the per-invocation subrequest limits
const BATCH = 50;
const TTL_MS = 10 * 60 * 1000;
const MIN_SCORE = 0.45; // bge-m3 cosine: below this the match is mostly noise

let cache: { list: Material[]; byUrl: Map<string, Material>; byId: Map<string, Material>; at: number } | null = null;

export async function loadMaterials(siteUrl: string): Promise<NonNullable<typeof cache>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache;
  const res = await fetch(new URL('/ai/materials.json', siteUrl));
  if (!res.ok) {
    if (cache) return cache;
    throw new Error(`materials fetch failed: ${res.status}`);
  }
  const { materials } = (await res.json()) as { materials: Material[] };
  cache = {
    list: materials,
    byUrl: new Map(materials.map((m) => [normUrl(m.url), m])),
    byId: new Map(materials.map((m) => [m.id, m])),
    at: Date.now(),
  };
  return cache;
}

const normUrl = (u: string) => u.replace(/^http:/, 'https:').replace(/\/+(#|$)/, '$1').toLowerCase();

const embedText = (m: Material) => `${m.title}${m.by ? ` — ${m.by}` : ''}. ${m.note}`.slice(0, 500);

async function hash(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function embed(ai: AI, texts: string[]): Promise<number[][]> {
  const out = (await ai.run(EMBED_MODEL, { text: texts })) as { data?: number[][] };
  if (!out?.data || out.data.length !== texts.length) throw new Error('embedding failed');
  return out.data;
}

export async function ensureIndexTable(db: D1) {
  await db.exec('CREATE TABLE IF NOT EXISTS material_index (id TEXT PRIMARY KEY, hash TEXT NOT NULL);');
}

/** Bring the vector index in line with materials.json. Returns what it did. */
export async function reindex(env: { SITE_URL: string; AI?: AI; VECTORS?: VectorIndex }, db: D1) {
  if (!env.AI || !env.VECTORS) throw new Error('AI or VECTORS binding missing');
  cache = null; // always read the latest list
  const { list } = await loadMaterials(env.SITE_URL);
  await ensureIndexTable(db);
  const { results } = await db.prepare('SELECT id, hash FROM material_index').all<{ id: string; hash: string }>();
  const known = new Map(results.map((r) => [r.id, r.hash]));

  const want = new Map<string, string>();
  for (const m of list) want.set(m.id, await hash(`${embedText(m)}|${m.type}|${m.topic}`));

  const changed = list.filter((m) => known.get(m.id) !== want.get(m.id));
  const gone = [...known.keys()].filter((id) => !want.has(id));

  const todo = changed.slice(0, MAX_PER_RUN);
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const vectors = await embed(env.AI, batch.map(embedText));
    await env.VECTORS.upsert(batch.map((m, k) => ({ id: m.id, values: vectors[k], metadata: { type: m.type, topic: m.topic } })));
    await db.batch(batch.map((m) => db.prepare('INSERT OR REPLACE INTO material_index (id, hash) VALUES (?, ?)').bind(m.id, want.get(m.id))));
  }
  if (gone.length) {
    for (let i = 0; i < gone.length; i += 100) await env.VECTORS.deleteByIds(gone.slice(i, i + 100));
    await db.batch(gone.map((id) => db.prepare('DELETE FROM material_index WHERE id = ?').bind(id)));
  }
  return { total: list.length, embedded: todo.length, remaining: changed.length - todo.length, removed: gone.length };
}

/** words and CJK pairs, for a rough keyword match */
function terms(s: string): string[] {
  const out = new Set<string>();
  const low = s.toLowerCase();
  for (const w of low.match(/[a-z0-9+#.]{2,}/g) ?? []) out.add(w);
  for (const run of low.match(/[㐀-鿿]+/g) ?? []) {
    if (run.length === 1) out.add(run);
    for (let i = 0; i < run.length - 1; i++) out.add(run.slice(i, i + 2));
  }
  return [...out];
}

function keywordSearch(list: Material[], question: string, k: number): Material[] {
  const qs = terms(question);
  if (!qs.length) return [];
  const scored: { m: Material; s: number }[] = [];
  for (const m of list) {
    const title = m.title.toLowerCase();
    const rest = `${m.by} ${m.note}`.toLowerCase();
    let s = 0;
    for (const q of qs) s += (title.includes(q) ? 3 : 0) + (rest.includes(q) ? 1 : 0);
    if (s > 0) scored.push({ m, s: s + (m.type === 'book' && m.shelf === 'done' ? 0.5 : 0) });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, k).map((x) => x.m);
}

/**
 * The materials to show the model for one question: the closest by meaning (Vectorize), the
 * best keyword matches, and always the journey and projects (few, and often relevant).
 */
export async function findMaterials(
  env: { SITE_URL: string; AI?: AI; VECTORS?: VectorIndex },
  question: string,
  trace?: { source: string; id: string; title: string; score?: number }[],
): Promise<Material[]> {
  const { list, byId } = await loadMaterials(env.SITE_URL);
  const picked = new Map<string, Material>();
  try {
    if (env.AI && env.VECTORS) {
      const [vec] = await embed(env.AI, [question]);
      const { matches } = await env.VECTORS.query(vec, { topK: 20 });
      for (const hit of matches) {
        const m = byId.get(hit.id);
        trace?.push({ source: 'vector', id: hit.id, title: m?.title ?? '?', score: +hit.score.toFixed(3) });
        if (m && hit.score >= MIN_SCORE) picked.set(m.id, m);
      }
    }
  } catch (err) {
    console.error('vector search failed, keywords only', String(err));
    trace?.push({ source: 'vector-error', id: '', title: String(err) });
  }
  // keywords only fill in when meaning-search found little
  for (const m of keywordSearch(list, question, 12)) {
    if (picked.size >= 24) break;
    if (!picked.has(m.id)) { picked.set(m.id, m); trace?.push({ source: 'keyword', id: m.id, title: m.title }); }
  }
  for (const m of list) if (m.type === 'journey' || m.type === 'project') picked.set(m.id, m);
  return [...picked.values()];
}

const SHELF = { doing: 'reading', done: 'read', mark: 'want to read' } as const;

export function materialLines(ms: Material[]): string {
  return ms
    .map((m) => {
      const meta = [m.type === 'book' && m.shelf ? `${SHELF[m.shelf]} ${m.date.slice(0, 7)}` : m.date.slice(0, 4), m.stars ? `${m.stars}/5` : '']
        .filter(Boolean)
        .join(', ');
      return `- [${m.type}] ${m.title}${m.by ? ` — ${m.by}` : ''} (${meta}) ${m.note.slice(0, 220)} <${m.url}>`;
    })
    .join('\n');
}

/** Which materials an answer cites: the links in it that point at a material. */
export function citedIds(answer: string, byUrl: Map<string, Material>): string[] {
  const ids = new Set<string>();
  for (const [, url] of answer.matchAll(/\]\(<?(https?:\/\/[^\s)>]+)>?\)/g)) {
    const m = byUrl.get(normUrl(url));
    if (m) ids.add(m.id);
  }
  return [...ids];
}
