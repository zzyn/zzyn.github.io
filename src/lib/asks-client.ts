// Client side of the asks page: send one question to the worker, stream the answer in,
// then show the published Q&As. Text follows the 太极 language switch.
import { renderMarkdown, escapeHtml } from './markdown';

type Text = { en: string; zh: string };
type Config = { endpoint: string; placeholder: Text; saved: Text; none: Text; count: Text; yours: Text; loadError: Text; offline: Text; error: Text; quota: Text };
type Ask = { id: string; question: string; answer: string; lang: string; created_at: string; cites: string[] };
type MapData = { W: number; ROW: number; H: number; index: Record<string, [number, number, string]> };

const lang = () => (document.documentElement.dataset.lang === 'zh' ? 'zh' : 'en');
const say = (t: Text) => `<span class="t-en" lang="en">${escapeHtml(t.en)}</span><span class="t-zh" lang="zh-CN">${escapeHtml(t.zh)}</span>`;

/** read a `data: {...}` event stream, calling `on` for each event */
async function readEvents(res: Response, on: (msg: { t?: string; id?: string; cites?: string[]; error?: string }) => void) {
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

function dateOf(iso: string) {
  const d = new Date(iso);
  return {
    en: d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
    zh: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
  };
}

function ago(iso: string): Text {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return { en: 'just now', zh: '刚刚' };
  if (m < 60) return { en: `${m} min ago`, zh: `${m}分钟前` };
  if (m < 1440) return { en: `${Math.floor(m / 60)} h ago`, zh: `${Math.floor(m / 60)}小时前` };
  if (m < 43200) return { en: `${Math.floor(m / 1440)} d ago`, zh: `${Math.floor(m / 1440)}天前` };
  return dateOf(iso);
}

/** The materials map: light the materials one answer cites and draw them to the target. */
function mapControl(root: HTMLElement) {
  const raw = root.querySelector('[data-mmap]')?.textContent;
  if (!raw) return { light: (_: string[]) => {} };
  const { W, ROW, H, index } = JSON.parse(raw) as MapData;
  const lit = root.querySelector<SVGGElement>('[data-lit]')!;
  const labels = [...root.querySelectorAll<HTMLElement>('.mmap__labels li')];
  const target = root.querySelector<HTMLElement>('[data-target]')!;
  const NS = 'http://www.w3.org/2000/svg';
  const tx = W - 12, ty = H / 2;
  target.style.top = `${(ty / H) * 100}%`;
  return {
    light(ids: string[] = []) {
      lit.replaceChildren();
      const rows = new Set<number>();
      const hits = (ids ?? []).map((id) => index[id]).filter(Boolean);
      for (const [x, row, title] of hits) {
        rows.add(row);
        const top = row * ROW + 3, bottom = (row + 1) * ROW - 3, mid = row * ROW + ROW / 2;
        const curve = document.createElementNS(NS, 'path');
        curve.setAttribute('class', 'mmap__curve');
        curve.setAttribute('d', `M${x} ${mid}C${x + (tx - x) * 0.55} ${mid} ${tx - 40} ${ty} ${tx} ${ty}`);
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('class', 'mmap__hit');
        Object.entries({ x1: x, x2: x, y1: top, y2: bottom }).forEach(([k, v]) => line.setAttribute(k, String(v)));
        const tip = document.createElementNS(NS, 'title');
        tip.textContent = title;
        line.appendChild(tip);
        lit.append(curve, line);
      }
      labels.forEach((l, i) => l.classList.toggle('is-lit', rows.has(i)));
      target.classList.toggle('is-on', hits.length > 0);
    },
  };
}

export function initAsks() {
  const root = document.querySelector<HTMLElement>('[data-asks]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const config: Config = JSON.parse(root.querySelector('[data-asks-config]')!.textContent || '{}');
  const $ = <E extends Element>(s: string) => root.querySelector<E>(s)!;
  const form = $<HTMLFormElement>('[data-ask-form]');
  const input = $<HTMLTextAreaElement>('[data-ask-input]');
  const submit = $<HTMLButtonElement>('[data-ask-submit]');
  const result = $<HTMLElement>('[data-ask-result]');
  const qEl = $<HTMLElement>('[data-ask-q]');
  const aEl = $<HTMLElement>('[data-ask-a]');
  const status = $<HTMLElement>('[data-ask-status]');
  const again = $<HTMLButtonElement>('[data-ask-again]');
  const list = $<HTMLOListElement>('[data-asks-list]');
  const empty = $<HTMLElement>('[data-asks-empty]');

  // the placeholder can't hold two languages, so follow the switch
  const place = () => { input.placeholder = config.placeholder[lang()]; };
  place();
  new MutationObserver(place).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || submit.disabled) return;
    submit.disabled = true;
    form.hidden = true;
    result.hidden = false;
    again.hidden = true;
    qEl.textContent = question;
    aEl.innerHTML = '<span class="chat__dots"><i></i><i></i><i></i></span>';
    status.innerHTML = '';
    let text = '';
    let id = '';
    let cites: string[] = [];
    try {
      if (!config.endpoint) throw new Error('offline');
      const res = await fetch(new URL('/ask', config.endpoint), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, lang: lang() }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error === 'quota' ? 'quota' : `HTTP ${res.status}`);
      }
      let frame = 0;
      await readEvents(res, (msg) => {
        if (msg.error) throw new Error(msg.error);
        if (msg.id) id = msg.id;
        if (msg.cites) cites = msg.cites;
        if (msg.t) {
          text += msg.t;
          if (!frame) frame = requestAnimationFrame(() => { frame = 0; aEl.innerHTML = renderMarkdown(text); });
        }
      });
      cancelAnimationFrame(frame);
      if (!text) throw new Error('empty');
      aEl.innerHTML = renderMarkdown(text);
      if (id) status.innerHTML = say(config.saved);
      showMine({ id: id || 'mine', question, answer: text, lang: lang(), created_at: new Date().toISOString(), cites });
      input.value = '';
    } catch (err) {
      const reason = (err as Error).message;
      const msg = reason === 'offline' ? config.offline : reason === 'quota' ? config.quota : config.error;
      aEl.innerHTML = (text ? renderMarkdown(text) : '') + `<p class="ask__error">${say(msg)}</p>`;
    } finally {
      submit.disabled = false;
      again.hidden = false;
    }
  });

  again.addEventListener('click', () => {
    result.hidden = true;
    form.hidden = false;
    input.focus();
  });

  const map = mapControl(root);
  const count = root.querySelector<HTMLElement>('[data-others-count]');
  const recent = root.querySelector<HTMLOListElement>('[data-recent]');
  const more = root.querySelector<HTMLElement>('[data-others-more]');
  const allHeading = root.querySelector<HTMLElement>('[data-asks-all]');
  let shown: (Ask & { mine?: boolean })[] = [];
  let active = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  function activate(i: number) {
    active = i;
    recent?.querySelectorAll('li').forEach((li, k) => li.classList.toggle('is-active', k === i));
    map.light(shown[i]?.cites ?? []);
  }
  function renderRecent() {
    if (!recent) return;
    recent.innerHTML = shown.map((a) => `
      <li class="${a.mine ? 'is-mine' : ''}">
        <button type="button">
          <span class="recent__when">${a.mine ? say(config.yours) + ' · ' : ''}${say(ago(a.created_at))}</span>
          <span class="recent__q">${escapeHtml(a.question)}</span>
        </button>
      </li>`).join('');
    recent.querySelectorAll('button').forEach((btn, i) => {
      btn.addEventListener('mouseenter', () => { stop(); activate(i); });
      btn.addEventListener('focus', () => { stop(); activate(i); });
      btn.addEventListener('click', () => {
        const a = shown[i];
        if (a.mine) { result.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
        const d = list.querySelector<HTMLDetailsElement>(`#q-${CSS.escape(a.id)} details`);
        if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      });
    });
    activate(Math.min(active, Math.max(0, shown.length - 1)));
  }
  const stop = () => { clearInterval(timer); timer = undefined; };
  const rotate = () => {
    stop();
    if (shown.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => activate((active + 1) % shown.length), 6000);
    }
  };
  recent?.addEventListener('mouseleave', () => { if (!shown[0]?.mine) rotate(); });

  function showMine(a: Ask) {
    shown = [{ ...a, mine: true }, ...shown.filter((x) => !(x as { mine?: boolean }).mine)].slice(0, 4);
    stop();
    active = 0;
    renderRecent();
  }

  async function loadList() {
    if (!config.endpoint) { empty.innerHTML = say(config.none); empty.hidden = false; return; }
    try {
      const res = await fetch(new URL('/asks', config.endpoint));
      if (!res.ok) throw new Error(String(res.status));
      const { asks, total = asks.length } = (await res.json()) as { asks: Ask[]; total?: number };
      if (count && total) count.innerHTML = say({ en: config.count.en.replace('{n}', String(total)), zh: config.count.zh.replace('{n}', String(total)) });
      if (!asks.length) { empty.innerHTML = say(config.none); empty.hidden = false; return; }
      shown = [...shown.filter((x) => (x as { mine?: boolean }).mine), ...asks.slice(0, 4)].slice(0, 4);
      renderRecent();
      if (!shown[0]?.mine) rotate();
      if (more) more.hidden = false;
      if (allHeading) allHeading.hidden = false;
      list.innerHTML = asks.map((a) => `
        <li class="asked" id="q-${escapeHtml(a.id)}">
          <details>
            <summary>
              <span class="asked__q">${escapeHtml(a.question)}</span>
              <span class="asked__date">${say(dateOf(a.created_at))}</span>
            </summary>
            <div class="asked__a prose">${renderMarkdown(a.answer)}</div>
          </details>
        </li>`).join('');
      list.querySelectorAll<HTMLDetailsElement>('details').forEach((d, i) =>
        d.addEventListener('toggle', () => { if (d.open) { const k = shown.findIndex((x) => x.id === asks[i].id); if (k >= 0) { stop(); activate(k); } else map.light(asks[i].cites); } }),
      );
      // open the one a shared link points to
      const hit = location.hash.startsWith('#q-') && list.querySelector<HTMLDetailsElement>(`#${CSS.escape(location.hash.slice(1))} details`);
      if (hit) { hit.open = true; hit.scrollIntoView({ block: 'center' }); }
    } catch {
      empty.innerHTML = say(config.loadError);
      empty.hidden = false;
    }
  }
  loadList();
}
