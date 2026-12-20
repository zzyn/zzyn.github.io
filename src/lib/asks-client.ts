// Client side of the asks page (src/pages/asks.astro): ask a question and watch it being
// answered (steps, streamed text, numbered sources, a map of what it cites), see what others
// asked (the side panel and the full list), vote, report, share. Text follows the 太极 switch.
import qrcode from 'qrcode-generator';
import { escapeHtml } from './markdown';
import { renderAnswer, numbering, type Src } from './answer';

type Text = { en: string; zh: string };
type Config = Record<string, Text> & { endpoint: string; site: string; placeholder: { think: Text; read: Text } } & Record<string, unknown>;
type Ask = { id: string; question: string; answer: string; summary?: string; lang: string; created_at: string; cites: string[]; refs?: Src[]; votes?: number; mode?: string };
type Shown = Ask & { mine?: boolean; public?: boolean };
type MapData = { W: number; ROW: number; H: number; index: Record<string, [number, number, string, number]> };
type Event = { t?: string; step?: string; sources?: Src[]; id?: string; summary?: string; refs?: Src[]; cites?: string[]; left?: number; error?: string };

const lang = () => (document.documentElement.dataset.lang === 'zh' ? 'zh' : 'en');
const say = (t: Text) => `<span class="t-en" lang="en">${escapeHtml(t.en)}</span><span class="t-zh" lang="zh-CN">${escapeHtml(t.zh)}</span>`;
const fill = (t: Text, vars: Record<string, string | number>): Text => {
  const f = (s: string) => s.replace(/\{(\w+)\}/g, (_m, k) => String(vars[k] ?? ''));
  return { en: f(t.en), zh: f(t.zh) };
};

/** read a `data: {...}` event stream */
async function readEvents(res: Response, on: (msg: Event) => void) {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const ev of events) {
      const data = ev.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (data && data !== '[DONE]') on(JSON.parse(data));
    }
  }
}

function dateOf(iso: string): Text {
  const d = new Date(iso);
  return { en: d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), zh: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` };
}
function ago(iso: string): Text {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return { en: 'just now', zh: '刚刚' };
  if (m < 60) return { en: `${m} min ago`, zh: `${m}分钟前` };
  if (m < 1440) return { en: `${Math.floor(m / 60)} h ago`, zh: `${Math.floor(m / 60)}小时前` };
  if (m < 43200) return { en: `${Math.floor(m / 1440)} d ago`, zh: `${Math.floor(m / 1440)}天前` };
  return dateOf(iso);
}

/** which way to translate an answer: Chinese ones into English, anything else into Chinese */
function targetOf(answer: string): 'en' | 'zh' {
  const plain = answer.replace(/\[M\d+\]|[\s\p{P}\p{S}\d]/gu, '');
  const han = (plain.match(/\p{Script=Han}/gu) ?? []).length;
  return han > plain.length * 0.3 ? 'en' : 'zh';
}

// my own recent questions stay on this device, so they (and what they cite) survive a reload
const MINE = 'asks-mine';
const VOTED = 'asks-voted';
const store = <T>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) || '') as T; } catch { return fallback; } };
const keep = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };

// ---------------------------------------------------------------------------------------------
// the materials map: light what an answer cites (numbered when shown under an answer)

function mapTools(root: HTMLElement, config: Config) {
  const raw = root.querySelector('[data-mmap]')?.textContent;
  const base = root.querySelector<HTMLElement>('.others .mmap');
  if (!raw || !base) return { light: () => {}, mini: () => null as HTMLElement | null };
  const { W, ROW, H, index } = JSON.parse(raw) as MapData;
  const NS = 'http://www.w3.org/2000/svg';
  const tx = W - 12, ty = H / 2;

  function light(map: HTMLElement, ids: string[] = [], numbers?: Map<string, number>) {
    const lit = map.querySelector<SVGGElement>('[data-lit]')!;
    const plot = map.querySelector<HTMLElement>('.mmap__plot')!;
    const target = map.querySelector<HTMLElement>('[data-target]')!;
    lit.replaceChildren();
    plot.querySelectorAll('.mmap__num').forEach((n) => n.remove());
    target.style.top = `${(ty / H) * 100}%`;
    const rows = new Set<number>();
    const placed: { x: number; row: number }[] = [];
    for (const id of ids ?? []) {
      const hit = index[id];
      if (!hit) continue;
      const [x, row, title] = hit;
      rows.add(row);
      const mid = row * ROW + ROW / 2;
      const curve = document.createElementNS(NS, 'path');
      curve.setAttribute('class', 'mmap__curve');
      curve.setAttribute('d', `M${x} ${mid}C${x + (tx - x) * 0.55} ${mid} ${tx - 40} ${ty} ${tx} ${ty}`);
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('class', 'mmap__hit');
      Object.entries({ x1: x, x2: x, y1: row * ROW + 3, y2: (row + 1) * ROW - 3 }).forEach(([k, v]) => line.setAttribute(k, String(v)));
      const tip = document.createElementNS(NS, 'title');
      tip.textContent = title;
      line.appendChild(tip);
      lit.append(curve, line);
      const n = numbers?.get(id);
      if (n) {
        const a = document.createElement('a');
        a.className = 'mmap__num';
        a.textContent = String(n);
        a.title = title;
        // badges that would sit on top of each other step up
        const stack = placed.filter((p) => p.row === row && Math.abs(p.x - x) < W * 0.04).length;
        placed.push({ x, row });
        a.style.left = `${(x / W) * 100}%`;
        a.style.top = `calc(${((row * ROW + 2) / H) * 100}% - ${stack * 1.3}rem)`;
        const url = map.dataset[`u${n}`];
        if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
        plot.appendChild(a);
      }
    }
    map.querySelectorAll<HTMLElement>('.mmap__labels li').forEach((l, i) => l.classList.toggle('is-lit', rows.has(i)));
    target.classList.toggle('is-on', rows.size > 0);
  }

  /** a numbered copy of the map for one answer, with its caption */
  function mini(refs: Src[]): HTMLElement | null {
    const cited = refs.filter((r) => index[r.id]);
    if (!cited.length) return null;
    const wrap = document.createElement('div');
    wrap.className = 'ans__mapbox';
    const map = base!.cloneNode(true) as HTMLElement;
    map.classList.add('mmap--mini');
    cited.forEach((r) => { map.dataset[`u${r.n}`] = r.url; });
    const label = document.createElement('span');
    label.className = 'mmap__thisq';
    label.innerHTML = say(config.thisQ as Text);
    map.querySelector('.mmap__plot')!.appendChild(label);
    wrap.appendChild(map);
    const years = cited.map((r) => index[r.id][3]).filter(Boolean);
    const cap = document.createElement('p');
    cap.className = 'ans__mapcap';
    const [a, b] = [Math.min(...years), Math.max(...years)];
    cap.innerHTML = (cited.length === 1 ? say(config.litOne as Text) : say(fill((a === b ? config.litSame : config.lit) as Text, { n: cited.length, a, b })))
      + `<small>${say(config.mapNote as Text)}</small>`;
    wrap.appendChild(cap);
    requestAnimationFrame(() => light(map, cited.map((r) => r.id), new Map(cited.map((r) => [r.id, r.n!]))));
    return wrap;
  }

  return { light: (ids?: string[]) => light(base, ids), mini };
}

// ---------------------------------------------------------------------------------------------

export function initAsks() {
  const root = document.querySelector<HTMLElement>('[data-asks]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const config = JSON.parse(root.querySelector('[data-asks-config]')!.textContent || '{}') as Config;
  const T = (k: string) => config[k] as Text;
  const $ = <E extends Element>(s: string) => root.querySelector<E>(s)!;
  const api = (path: string) => new URL(path, config.endpoint);
  const maps = mapTools(root, config);

  const form = $<HTMLFormElement>('[data-ask-form]');
  const input = $<HTMLTextAreaElement>('[data-ask-input]');
  const submit = $<HTMLButtonElement>('[data-ask-submit]');
  const sitToggle = $<HTMLInputElement>('[data-ask-sit]');
  const sitBox = $<HTMLElement>('[data-ask-situation]');
  const leftEl = $<HTMLElement>('[data-ask-left]');
  const result = $<HTMLElement>('[data-ask-result]');
  const qEl = $<HTMLElement>('[data-ask-q]');
  const steps = [...root.querySelectorAll<HTMLLIElement>('[data-ask-steps] li')];
  const aEl = $<HTMLElement>('[data-ask-a]');
  const status = $<HTMLElement>('[data-ask-status]');
  const again = $<HTMLButtonElement>('[data-ask-again]');

  // ---- modes, placeholder, situation ----------------------------------------------------
  let mode: 'think' | 'read' = 'think';
  const place = () => { input.placeholder = config.placeholder[mode][lang()]; };
  place();
  new MutationObserver(place).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.mode as typeof mode;
    root.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    place();
    input.focus();
  }));
  sitToggle.addEventListener('change', () => { sitBox.hidden = !sitToggle.checked; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit(); });

  // ---- how it works ------------------------------------------------------------------------
  const dialog = $<HTMLDialogElement>('[data-explain]');
  $('[data-explain-open]').addEventListener('click', () => dialog.showModal());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  // ---- questions left today --------------------------------------------------------------------
  const showLeft = (n: number) => { leftEl.innerHTML = say(fill(T('left'), { n })); leftEl.classList.toggle('is-out', n <= 0); };
  if (config.endpoint) fetch(api('/usage')).then((r) => r.json()).then((u: { left: number }) => showLeft(u.left)).catch(() => {});

  // ---- the side panel ----------------------------------------------------------------------
  const count = root.querySelector<HTMLElement>('[data-others-count]');
  const recent = root.querySelector<HTMLOListElement>('[data-recent]');
  const recentEmpty = root.querySelector<HTMLElement>('[data-recent-empty]');
  const more = root.querySelector<HTMLElement>('[data-others-more]');
  let shown: Shown[] = [];
  let active = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => { clearInterval(timer); timer = undefined; };
  const rotate = () => {
    stop();
    if (shown.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => activate((active + 1) % shown.length), 6000);
  };
  function activate(i: number) {
    active = i;
    recent?.querySelectorAll('li').forEach((li, k) => li.classList.toggle('is-active', k === i));
    maps.light(shown[i]?.cites ?? []);
  }
  function renderRecent() {
    if (!recent) return;
    recent.innerHTML = shown.map((a) => `
      <li class="${a.mine ? 'is-mine' : ''}"><button type="button">
        <span class="recent__when">${a.mine ? say(T('yours')) + ' · ' + (a.public ? '' : say(T('pending')) + ' · ') : ''}${say(ago(a.created_at))}</span>
        <span class="recent__q">${escapeHtml(a.question)}</span>
      </button></li>`).join('');
    recent.querySelectorAll('button').forEach((btn, i) => {
      btn.addEventListener('mouseenter', () => { stop(); activate(i); });
      btn.addEventListener('focus', () => { stop(); activate(i); });
      btn.addEventListener('click', () => {
        const a = shown[i];
        if (a.mine && !a.public) { result.hidden = false; result.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        openItem(a.id, true);
      });
    });
    if (recentEmpty) recentEmpty.hidden = shown.length > 0;
    activate(Math.min(active, Math.max(0, shown.length - 1)));
  }
  recent?.addEventListener('mouseleave', () => { if (!shown[0]?.mine) rotate(); });
  // once per visit, forget my saved questions that were deleted or hidden in review
  let pruned = false;
  async function pruneMine() {
    if (pruned) return;
    pruned = true;
    const saved = store<Shown[]>(MINE, []);
    if (!saved.length) return;
    try {
      const res = await fetch(api(`/asks/exist?ids=${saved.map((m) => encodeURIComponent(m.id)).join(',')}`));
      if (!res.ok) return;
      const { ids } = (await res.json()) as { ids: string[] };
      const kept = new Set(ids);
      keep(MINE, saved.filter((m) => kept.has(m.id)));
    } catch {}
  }
    function showMine(a: Ask) {
    keep(MINE, [{ ...a, mine: true }, ...store<Shown[]>(MINE, []).filter((x) => x.id !== a.id)].slice(0, 3));
    shown = [{ ...a, mine: true }, ...shown.filter((x) => x.id !== a.id)].slice(0, 4);
    stop();
    active = 0;
    renderRecent();
  }

  // ---- the full list -----------------------------------------------------------------------
  const list = $<HTMLOListElement>('[data-asks-list]');
  const empty = $<HTMLElement>('[data-asks-empty]');
  const moreBtn = $<HTMLButtonElement>('[data-qa-more]');
  let sort: 'recent' | 'top' = 'recent';
  let offset = 0;
  const loaded = new Map<string, Ask>();
  const voted = new Set(store<string[]>(VOTED, []));

  const itemHtml = (a: Ask) => `
    <li class="qa__item" id="q-${escapeHtml(a.id)}" data-id="${escapeHtml(a.id)}">
      <div class="qa__row">
        <button type="button" class="qa__open" aria-expanded="false">
          <span class="qa__when">${say(ago(a.created_at))}</span>
          <span class="qa__q">${escapeHtml(a.question)}</span>
          <span class="qa__sum">${escapeHtml(a.summary || '')}</span>
        </button>
        <button type="button" class="qa__vote${voted.has(a.id) ? ' is-voted' : ''}" data-vote aria-label="helpful">▲<span>${a.votes || ''}</span></button>
      </div>
      <div class="qa__detail" hidden></div>
    </li>`;

  function detailHtml(a: Ask) {
    const url = `${config.site.replace(/\/$/, '')}/asks/?q=${a.id}`;
    const to = targetOf(a.answer);
    return `
      <p class="qa__trans"><button type="button" data-translate="${to}">${say(T(to === 'en' ? 'toEn' : 'toZh'))}</button><span data-trans-note></span></p>
      <div class="ans">${renderAnswer(a.answer, a.refs ?? [], { map: true })}</div>
      <div class="share">
        <p class="share__label">${say(T('share'))}</p>
        <a class="share__url" href="${escapeHtml(url)}">${escapeHtml(url.replace(/^https?:\/\//, ''))}</a>
        <div class="share__btns">
          <button type="button" data-copy="${escapeHtml(url)}">${say(T('copy'))}</button>
          <button type="button" data-qr="${escapeHtml(url)}">${say(T('qr'))}</button>
          ${'share' in navigator ? `<button type="button" data-send="${escapeHtml(url)}">${say(T('send'))}</button>` : ''}
        </div>
        <div class="share__qr" hidden></div>
      </div>
      <p class="qa__ai">${say(T('ai'))}</p>
      <div class="qa__actions">
        <button type="button" data-vote class="${voted.has(a.id) ? 'is-voted' : ''}">▲ ${say(T('helpful'))}</button>
        <button type="button" data-similar>${say(T('similar'))}</button>
        <button type="button" class="qa__report" data-report>${say(T('report'))} ↗</button>
      </div>`;
  }

  function fillDetail(li: HTMLElement, a: Ask) {
    const box = li.querySelector<HTMLElement>('.qa__detail')!;
    box.innerHTML = detailHtml(a);
    drawAnswer(box.querySelector<HTMLElement>('.ans')!, a.answer, a.refs ?? []);
  }
  function drawAnswer(el: HTMLElement, text: string, refs: Src[], question?: string) {
    el.innerHTML = (question ? `<p class="qa__tq">${escapeHtml(question)}</p>` : '') + renderAnswer(text, refs, { map: true });
    const slot = el.querySelector('[data-ans-map]');
    const mini = maps.mini(numbering(text, refs));
    if (slot) mini ? slot.replaceWith(mini) : slot.remove();
  }

  // ---- Chinese ⇄ English: made once on the worker, kept there and here --------------------
  const translations = new Map<string, { question: string; answer: string }>();
  async function toggleTranslation(li: HTMLElement, a: Ask, btn: HTMLButtonElement) {
    const el = li.querySelector<HTMLElement>('.ans')!;
    const note = li.querySelector<HTMLElement>('[data-trans-note]')!;
    const to = btn.dataset.translate as 'en' | 'zh';
    if (btn.dataset.showing) {
      delete btn.dataset.showing;
      drawAnswer(el, a.answer, a.refs ?? []);
      btn.innerHTML = say(T(to === 'en' ? 'toEn' : 'toZh'));
      note.innerHTML = '';
      return;
    }
    let tr = translations.get(a.id);
    if (!tr) {
      btn.disabled = true;
      note.innerHTML = say(T('translating'));
      try {
        const res = await fetch(api(`/asks/${a.id}/translate`), { method: 'POST', signal: AbortSignal.timeout(90000) });
        const body = (await res.json().catch(() => ({}))) as { question?: string; answer?: string; error?: string };
        if (!res.ok || !body.answer) throw new Error(body.error || String(res.status));
        tr = { question: body.question ?? '', answer: body.answer };
        translations.set(a.id, tr);
      } catch (err) {
        note.innerHTML = say(T((err as Error).message === 'quota' ? 'quota' : 'transError'));
        return;
      } finally {
        btn.disabled = false;
      }
    }
    btn.dataset.showing = '1';
    drawAnswer(el, tr.answer, a.refs ?? [], tr.question);
    btn.innerHTML = say(T('original'));
    note.innerHTML = say(T('machine'));
  }

  function openItem(id: string, scroll = false) {
    const li = list.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    if (!li) return;
    const box = li.querySelector<HTMLElement>('.qa__detail')!;
    if (!box.innerHTML) fillDetail(li, loaded.get(id)!);
    box.hidden = false;
    li.classList.add('is-open');
    li.querySelector('.qa__open')!.setAttribute('aria-expanded', 'true');
    const k = shown.findIndex((x) => x.id === id);
    if (k >= 0) { stop(); activate(k); }
    if (scroll) li.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function loadList(reset = false) {
    if (!config.endpoint) { empty.innerHTML = say(T('none')); empty.hidden = false; return; }
    if (reset) { offset = 0; list.innerHTML = ''; }
    // say it's loading while the list is empty, and give up after 15 s instead of staying blank
    if (!list.children.length) { empty.innerHTML = say(T('loading')); empty.hidden = false; }
    try {
      const res = await fetch(api(`/asks?sort=${sort}&offset=${offset}&limit=10`), { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(String(res.status));
      const { asks, total = asks.length } = (await res.json()) as { asks: Ask[]; total?: number };
      if (count && total) count.innerHTML = say(fill(T('count'), { n: total }));
      asks.forEach((a) => loaded.set(a.id, a));
      list.insertAdjacentHTML('beforeend', asks.filter((a) => !list.querySelector(`[data-id="${CSS.escape(a.id)}"]`)).map(itemHtml).join(''));
      offset += asks.length;
      moreBtn.hidden = offset >= total;
      moreBtn.innerHTML = say(T('more'));
      empty.innerHTML = say(T('none'));
      empty.hidden = list.children.length > 0;
      // the side panel: my own recent questions, then the latest public ones
      if (reset || !shown.length) {
        const pub = new Set(asks.map((a) => a.id));
        await pruneMine();
        const mine = store<Shown[]>(MINE, []).filter((m) => Date.now() - Date.parse(m.created_at) < 14 * 864e5).map((m) => ({ ...m, public: pub.has(m.id) }));
        const fresh = shown.filter((x) => x.mine && !mine.some((m) => m.id === x.id));
        const latest = sort === 'recent' ? asks : [...asks].sort((a, b) => b.created_at.localeCompare(a.created_at));
        shown = [...fresh, ...mine, ...latest.filter((a) => !mine.some((m) => m.id === a.id))].slice(0, 4);
        renderRecent();
        if (recentEmpty) { recentEmpty.innerHTML = say(T('noneYet')); recentEmpty.hidden = shown.length > 0; }
        if (more) more.hidden = !asks.length;
        if (shown.length && !shown[0].mine) rotate();
      }
    } catch {
      empty.innerHTML = say(T('loadError'));
      empty.hidden = false;
    }
  }

  // list interactions
  list.addEventListener('click', async (e) => {
    const el = e.target as Element;
    const li = el.closest<HTMLElement>('.qa__item');
    if (!li) return;
    const id = li.dataset.id!;
    const a = loaded.get(id)!;
    if (el.closest('.qa__open')) {
      const box = li.querySelector<HTMLElement>('.qa__detail')!;
      if (box.hidden) openItem(id);
      else { box.hidden = true; li.classList.remove('is-open'); el.closest('.qa__open')!.setAttribute('aria-expanded', 'false'); }
      return;
    }
    const tbtn = el.closest<HTMLButtonElement>('[data-translate]');
    if (tbtn) { if (!tbtn.disabled) toggleTranslation(li, a, tbtn); return; }
    if (el.closest('[data-vote]')) {
      if (voted.has(id)) return;
      voted.add(id);
      keep(VOTED, [...voted]);
      li.querySelectorAll('[data-vote]').forEach((b) => b.classList.add('is-voted'));
      try {
        const r = (await (await fetch(api(`/asks/${id}/vote`), { method: 'POST' })).json()) as { votes?: number };
        if (r.votes != null) { a.votes = r.votes; li.querySelector('.qa__vote span')!.textContent = String(r.votes || ''); }
      } catch {}
      return;
    }
    if (el.closest('[data-similar]')) {
      input.value = a.question;
      result.hidden = true;
      form.hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
      return;
    }
    if (el.closest('[data-report]')) {
      const note = prompt(T('reportAsk')[lang()]);
      if (note === null) return;
      await fetch(api(`/asks/${id}/report`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ note }) }).catch(() => {});
      (el.closest('[data-report]') as HTMLElement).innerHTML = say(T('reported'));
      return;
    }
    const copy = el.closest<HTMLButtonElement>('[data-copy]');
    if (copy) {
      await navigator.clipboard?.writeText(copy.dataset.copy!).catch(() => {});
      const was = copy.innerHTML;
      copy.innerHTML = say(T('copied'));
      setTimeout(() => { copy.innerHTML = was; }, 1500);
      return;
    }
    const qr = el.closest<HTMLButtonElement>('[data-qr]');
    if (qr) {
      const box = li.querySelector<HTMLElement>('.share__qr')!;
      if (!box.innerHTML) {
        const code = qrcode(0, 'M');
        code.addData(qr.dataset.qr!);
        code.make();
        box.innerHTML = code.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      }
      box.hidden = !box.hidden;
      return;
    }
    const send = el.closest<HTMLButtonElement>('[data-send]');
    if (send) navigator.share?.({ title: a.question, url: send.dataset.send! }).catch(() => {});
  });

  root.querySelectorAll<HTMLButtonElement>('[data-sort]').forEach((b) => b.addEventListener('click', () => {
    sort = b.dataset.sort as typeof sort;
    root.querySelectorAll('[data-sort]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    loadList(true);
  }));
  $('[data-qa-refresh]').addEventListener('click', () => loadList(true));
  moreBtn.addEventListener('click', () => loadList());

  // ---- asking ----------------------------------------------------------------------------------
  const STEP = { search: 0, match: 1, write: 2, check: 3 } as Record<string, number>;
  const setStep = (k: number) => steps.forEach((li, i) => { li.classList.toggle('is-done', i < k); li.classList.toggle('is-now', i === k); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || submit.disabled) return;
    const situation = sitToggle.checked
      ? Object.fromEntries([...sitBox.querySelectorAll<HTMLInputElement>('[data-sit]')].map((i) => [i.dataset.sit!, i.value.trim()]).filter(([, v]) => v))
      : undefined;
    submit.disabled = true;
    result.hidden = false;
    again.hidden = true;
    qEl.textContent = question;
    status.innerHTML = '';
    aEl.innerHTML = '';
    steps.forEach((li) => li.parentElement!.hidden = false);
    setStep(0);
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });

    let text = '';
    let sources: Src[] = [];
    let final: Event | null = null;
    let frame = 0;
    const draw = () => { aEl.innerHTML = renderAnswer(text, sources, { map: true }); };
    try {
      if (!config.endpoint) throw new Error('offline');
      const res = await fetch(api('/ask'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, lang: lang(), mode, situation }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error === 'daily' ? 'daily' : body.error === 'quota' ? 'quota' : `HTTP ${res.status}`);
      }
      await readEvents(res, (msg) => {
        if (msg.error) throw new Error(msg.error);
        if (msg.step && msg.step in STEP) setStep(STEP[msg.step]);
        if (msg.left != null) showLeft(msg.left);
        if (msg.sources) sources = msg.sources;
        if (msg.t) { text += msg.t; if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); }
        if (msg.id) final = msg;
      });
      cancelAnimationFrame(frame);
      if (!text) throw new Error('empty');
      setStep(4);
      const done = final as Event | null;
      if (done?.refs) sources = done.refs;
      draw();
      const slot = aEl.querySelector('[data-ans-map]');
      const mini = maps.mini(numbering(text, sources));
      if (slot) mini ? slot.replaceWith(mini) : slot.remove();
      if (done?.id) {
        status.innerHTML = say(T('saved')) + ' ' + say(T('shareLater'));
        showMine({ id: done.id, question, answer: text, summary: done.summary, lang: lang(), created_at: new Date().toISOString(), cites: done.cites ?? [], refs: done.refs });
      }
      input.value = '';
    } catch (err) {
      const reason = (err as Error).message;
      const msg = reason === 'offline' ? T('offline') : reason === 'quota' ? T('quota') : reason === 'daily' ? T('daily') : T('error');
      if (reason === 'daily') showLeft(0);
      if (text) draw();
      aEl.insertAdjacentHTML('beforeend', `<p class="ask__error">${say(msg)}</p>`);
    } finally {
      steps[0].parentElement!.hidden = true;
      submit.disabled = false;
      again.hidden = false;
    }
  });
  again.addEventListener('click', () => {
    result.hidden = true;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    input.focus();
  });

  // ---- a shared link: ?q=<id> ------------------------------------------------------------
  const shared = new URLSearchParams(location.search).get('q');
  loadList(true).then(async () => {
    if (!shared) return;
    if (!loaded.has(shared)) {
      try {
        const res = await fetch(api(`/asks/${shared}`));
        if (!res.ok) return;
        const a = (await res.json()) as Ask;
        loaded.set(a.id, a);
        list.insertAdjacentHTML('afterbegin', itemHtml(a));
        empty.hidden = true;
      } catch { return; }
    }
    openItem(shared, true);
  });
}
