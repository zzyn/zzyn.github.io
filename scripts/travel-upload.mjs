// Upload the private travel entries (private/travel/*.yaml) and their photos
// (private/travel/img/) to Cloudflare KV, through the chat worker's admin endpoint.
// The travel tab reads them back only after the password is entered.
//
//   pnpm travel:upload            (needs ADMIN_TOKEN — in .env.local or the environment)
//
// Only photos that changed since the last upload are sent (a hash per photo is kept in
// private/travel/.uploaded.json).
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';

const ENDPOINT = process.env.CHAT_ENDPOINT || 'https://zzyn-chat.zzyn125.workers.dev';
const DIR = path.resolve('private/travel');
const env = await fs.readFile('.env.local', 'utf-8').catch(() => '');
const TOKEN = process.env.ADMIN_TOKEN || env.match(/^ADMIN_TOKEN=(.+)$/m)?.[1]?.trim();
if (!TOKEN) { console.error('Set ADMIN_TOKEN (e.g. in .env.local: ADMIN_TOKEN=…)'); process.exit(1); }

const put = async (key, body, type) => {
  const res = await fetch(`${ENDPOINT}/admin/travel/${key}`, { method: 'PUT', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': type }, body });
  if (!res.ok) throw new Error(`${key}: HTTP ${res.status} ${await res.text()}`);
};

// entries, newest first (hometown last)
const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.yaml'));
const places = [];
for (const f of files) {
  const d = YAML.parse(await fs.readFile(path.join(DIR, f), 'utf-8'));
  const day = (v) => (v ? new Date(v).toISOString().slice(0, 10) : null);
  places.push({
    id: f.replace(/\.yaml$/, ''),
    place: d.place, placeZh: d.placeZh || '', country: d.country ?? { en: '', zh: '' },
    start: day(d.start), end: day(d.end), note: d.note ?? { en: '', zh: '' },
    lat: d.lat ?? null, lon: d.lon ?? null, home: !!d.home,
    photos: (d.photos ?? []).filter((p) => p?.src).map((p) => ({ name: path.basename(p.src), alt: p.alt ?? '' })),
  });
}
places.sort((a, b) => Number(a.home) - Number(b.home) || String(b.start).localeCompare(String(a.start)));

// photos: only new or changed ones
const sentFile = path.join(DIR, '.uploaded.json');
const sent = JSON.parse(await fs.readFile(sentFile, 'utf-8').catch(() => '{}'));
const wanted = new Set(places.flatMap((p) => p.photos.map((x) => x.name)));
let n = 0;
for (const name of wanted) {
  const buf = await fs.readFile(path.join(DIR, 'img', name)).catch(() => null);
  if (!buf) { console.warn(`! missing photo ${name}`); continue; }
  const hash = crypto.createHash('sha1').update(buf).digest('hex');
  if (sent[name] === hash) continue;
  await put(`photo:${name}`, buf, name.endsWith('.png') ? 'image/png' : 'image/jpeg');
  sent[name] = hash;
  n++;
}
await put('data', JSON.stringify({ updated: new Date().toISOString(), places }), 'application/json');
await fs.writeFile(sentFile, JSON.stringify(sent, null, 1));
console.log(`✓ ${places.length} places, ${n} photo(s) uploaded (${wanted.size} in use)`);
