// Pull my Douban book marks (在读 / 读过 / 想读) into src/data/douban/{doing,done,mark}/book.json.
// Run daily by .github/workflows/douban.yml; also works locally: node scripts/douban-sync.mjs
//
// Douban has no public API; this uses the same app endpoint as lizheming/doumark-action.
// Only the fields the site shows are kept. Covers are served by doumark's image proxy
// (Douban refuses covers shown on other sites); the proxy is asked to cache just the books
// the recs page actually shows.
import fs from 'node:fs/promises';
import path from 'node:path';

const USER = process.env.DOUBAN_ID || '14069630';
const API = `https://frodo.douban.com/api/v2/user/${USER}/interests`;
const API_KEY = '0ac44ae016490db2204ce0a042db2916';
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.16(0x18001023) NetType/WIFI Language/zh_CN',
  referer: 'https://servicewechat.com/wx2f9b06c1de1ccfca/84/page-frame.html',
};
const SHELVES = { doing: 12, done: 24, mark: 12 }; // shelf → how many the page shows
const OUT = path.resolve('src/data/douban');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(status, start, tries = 3) {
  const url = `${API}?${new URLSearchParams({ type: 'book', status, count: '50', start: String(start), apiKey: API_KEY })}`;
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i >= tries) throw new Error(`${status} @${start}: ${err.message}`);
      await sleep(2000 * i);
    }
  }
}

const slim = (it) => ({
  status: it.status,
  comment: it.comment || '',
  create_time: it.create_time,
  rating: it.rating ? { star_count: it.rating.star_count ?? it.rating.value ?? 0 } : null,
  subject: {
    id: String(it.subject.id),
    title: it.subject.title,
    url: it.subject.url,
    author: it.subject.author ?? [],
    card_subtitle: it.subject.card_subtitle ?? '',
    // the opening of the publisher's blurb: enough to sort it into a topic and find it again
    intro: String(it.subject.intro ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
  },
});

async function warmCover(id) {
  const direct = `https://dou-img.imnerd.org/book/${id}.jpg`;
  try {
    const head = await fetch(`${direct}?check=${Date.now()}`, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
    if (head.ok) return true;
    const fill = await fetch(`https://fetch-dou-img.imnerd.org/book/${id}.jpg`, { signal: AbortSignal.timeout(30000) });
    await fill.body?.cancel();
    return fill.ok;
  } catch {
    return false;
  }
}

let failed = false;
for (const [status, show] of Object.entries(SHELVES)) {
  const items = [];
  try {
    for (let start = 0; ; start += 50) {
      const data = await page(status, start);
      const batch = (data.interests ?? []).filter((it) => it?.subject?.id && it.subject.title);
      items.push(...batch.map(slim));
      if (!data.interests?.length || start + 50 >= (data.total ?? 0)) break;
      await sleep(400);
    }
  } catch (err) {
    // keep yesterday's file rather than writing a partial shelf
    console.error(`✗ ${status}: ${err.message} — keeping the previous data`);
    failed = true;
    continue;
  }
  items.sort((a, b) => String(b.create_time).localeCompare(String(a.create_time)));
  await fs.mkdir(path.join(OUT, status), { recursive: true });
  await fs.writeFile(path.join(OUT, status, 'book.json'), JSON.stringify(items, null, 1) + '\n');

  const warm = await Promise.all(items.slice(0, show).map((it) => warmCover(it.subject.id)));
  console.log(`✓ ${status}: ${items.length} books, covers ready ${warm.filter(Boolean).length}/${warm.length}`);
}
if (failed) process.exitCode = 1;
