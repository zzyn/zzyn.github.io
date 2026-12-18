// Client side of the chat panel: open/close, history in sessionStorage,
// streaming replies from the chat worker (Server-Sent Events, `data: {"t": "..."}`).

type Role = 'user' | 'assistant';
type Msg = { role: Role; content: string };
type Text = { en: string; zh: string };
type Config = { endpoint: string; offline: Text; error: Text; quota: Text };

const KEY = 'chat-history';
const lang = () => (document.documentElement.dataset.lang === 'zh' ? 'zh' : 'en');

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A deliberately small Markdown subset: paragraphs, bullet lists, **bold**, *italic*, `code`, [links](https://…). */
function renderMarkdown(src: string): string {
  const inline = (s: string) =>
    escapeHtml(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)[^\s)]+)\)/g, (_m, text, url) => {
        const external = !url.startsWith('/');
        return `<a href="${url}"${external ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
      });
  return src
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split('\n');
      if (lines.every((l) => /^\s*([-*]|\d+\.)\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`).join('')}</ul>`;
      }
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    })
    .join('');
}

export function initChat() {
  const root = document.querySelector<HTMLElement>('[data-chat-root]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';

  const config: Config = JSON.parse(root.querySelector('[data-chat-config]')!.textContent || '{}');
  const panel = root.querySelector<HTMLElement>('[data-chat]')!;
  const launch = root.querySelector<HTMLButtonElement>('[data-chat-open]')!;
  const log = root.querySelector<HTMLElement>('[data-chat-log]')!;
  const often = root.querySelector<HTMLElement>('[data-chat-often]')!;
  const form = root.querySelector<HTMLFormElement>('[data-chat-form]')!;
  const inputs = [...form.querySelectorAll<HTMLInputElement>('.chat__input')];
  const activeInput = () => inputs.find((i) => i.lang.startsWith(lang()))!;

  let history: Msg[] = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch {}
  let busy = false;

  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(history)); } catch {} };
  const scrollDown = () => { log.scrollTop = log.scrollHeight; };

  function bubble(role: Role, content = '') {
    const el = document.createElement('div');
    el.className = `chat__msg chat__msg--${role === 'user' ? 'me' : 'ai'}`;
    if (role === 'user') el.textContent = content;
    else el.innerHTML = renderMarkdown(content);
    log.appendChild(el);
    scrollDown();
    return el;
  }

  function renderHistory() {
    log.querySelectorAll('.chat__msg:not(:first-child)').forEach((n) => n.remove());
    often.hidden = history.length > 0;
    for (const m of history) bubble(m.role, m.content);
  }

  function open() {
    panel.hidden = false;
    launch.classList.add('is-hidden');
    launch.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => activeInput().focus());
    scrollDown();
  }
  function close() {
    panel.hidden = true;
    launch.classList.remove('is-hidden');
    launch.setAttribute('aria-expanded', 'false');
    launch.focus();
  }

  async function ask(question: string) {
    question = question.trim();
    if (!question || busy) return;
    busy = true;
    often.hidden = true;
    history.push({ role: 'user', content: question });
    save();
    bubble('user', question);

    const reply = bubble('assistant');
    reply.classList.add('is-typing');
    reply.innerHTML = '<span class="chat__dots"><i></i><i></i><i></i></span>';

    let text = '';
    try {
      if (!config.endpoint) throw new Error('offline');
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-12), lang: lang() }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error === 'quota' ? 'quota' : `HTTP ${res.status}`);
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      let frame = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';
        for (const ev of events) {
          const data = ev.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
          if (!data || data === '[DONE]') continue;
          const msg = JSON.parse(data) as { t?: string; error?: string };
          if (msg.error) throw new Error(msg.error);
          if (msg.t) text += msg.t;
        }
        if (text && !frame) {
          frame = requestAnimationFrame(() => {
            frame = 0;
            reply.classList.remove('is-typing');
            reply.innerHTML = renderMarkdown(text);
            scrollDown();
          });
        }
      }
      if (!text) throw new Error('empty reply');
      cancelAnimationFrame(frame);
      reply.classList.remove('is-typing');
      reply.innerHTML = renderMarkdown(text);
      history.push({ role: 'assistant', content: text });
      save();
    } catch (err) {
      const reason = (err as Error).message;
      const fallback = reason === 'offline' ? config.offline : reason === 'quota' ? config.quota : config.error;
      reply.classList.remove('is-typing');
      reply.classList.add('is-error');
      reply.innerHTML = renderMarkdown(text ? `${text}\n\n_${fallback[lang()]}_` : fallback[lang()]);
      history.pop(); // let the visitor retry the same question
      save();
    } finally {
      busy = false;
      scrollDown();
    }
  }

  launch.addEventListener('click', open);
  root.querySelector('[data-chat-close]')!.addEventListener('click', close);
  root.querySelector('[data-chat-reset]')!.addEventListener('click', () => {
    history = [];
    save();
    renderHistory();
    activeInput().focus();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-chat-ask]').forEach((b) =>
    b.addEventListener('click', () => ask(b.dataset.chatAsk || '')),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = activeInput();
    const q = input.value;
    inputs.forEach((i) => (i.value = ''));
    ask(q);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) close();
  });

  renderHistory();
}
