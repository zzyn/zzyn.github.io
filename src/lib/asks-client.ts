// Client side of the asks page: send one question to the worker, stream the answer in,
// then show the published Q&As. Text follows the 太极 language switch.
import { renderMarkdown, escapeHtml } from './markdown';

type Text = { en: string; zh: string };
type Config = { endpoint: string; placeholder: Text; saved: Text; none: Text; loadError: Text; offline: Text; error: Text; quota: Text };
type Ask = { id: string; question: string; answer: string; lang: string; created_at: string };

const lang = () => (document.documentElement.dataset.lang === 'zh' ? 'zh' : 'en');
const say = (t: Text) => `<span class="t-en" lang="en">${escapeHtml(t.en)}</span><span class="t-zh" lang="zh-CN">${escapeHtml(t.zh)}</span>`;

/** read a `data: {...}` event stream, calling `on` for each event */
async function readEvents(res: Response, on: (msg: { t?: string; id?: string; error?: string }) => void) {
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
        if (msg.t) {
          text += msg.t;
          if (!frame) frame = requestAnimationFrame(() => { frame = 0; aEl.innerHTML = renderMarkdown(text); });
        }
      });
      cancelAnimationFrame(frame);
      if (!text) throw new Error('empty');
      aEl.innerHTML = renderMarkdown(text);
      if (id) status.innerHTML = say(config.saved);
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

  async function loadList() {
    if (!config.endpoint) { empty.innerHTML = say(config.none); empty.hidden = false; return; }
    try {
      const res = await fetch(new URL('/asks', config.endpoint));
      if (!res.ok) throw new Error(String(res.status));
      const { asks } = (await res.json()) as { asks: Ask[] };
      if (!asks.length) { empty.innerHTML = say(config.none); empty.hidden = false; return; }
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
      // open the one a shared link points to
      const hit = location.hash && list.querySelector<HTMLDetailsElement>(`${CSS.escape(location.hash)} details`);
      if (hit) { hit.open = true; hit.scrollIntoView({ block: 'center' }); }
    } catch {
      empty.innerHTML = say(config.loadError);
      empty.hidden = false;
    }
  }
  loadList();
}
