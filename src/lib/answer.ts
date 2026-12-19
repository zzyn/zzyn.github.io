// Renders an asks answer: the one-line conclusion, sections with numbered citations
// (superscripts, plus "sources 1 2" under each section), 「AI推演」 badges on sections that are
// the model's own reasoning, the limits note, and the list of sources it went back to.
// Tags like [M3] come from the worker; they are numbered here in order of first use.
import { escapeHtml, inline, renderMarkdown } from './markdown';

export type Src = { tag: string; id: string; type: string; title: string; by?: string; url: string; n?: number };
type Text = { en: string; zh: string };
const say = (t: Text) => `<span class="t-en" lang="en">${escapeHtml(t.en)}</span><span class="t-zh" lang="zh-CN">${escapeHtml(t.zh)}</span>`;

const TYPE: Record<string, Text> = {
  book: { en: 'book', zh: '书' }, journey: { en: 'role', zh: '经历' }, project: { en: 'project', zh: '项目' },
  writing: { en: 'writing', zh: '文章' }, video: { en: 'video', zh: '视频' }, page: { en: 'page', zh: '页面' },
};
const AI_INFERENCE = /\s*[（(]\s*(AI\s*推演|AI\s*inference)\s*[)）]\s*$/i;
const LIMITS = /^\*\*\s*(这个回答的边界|回答的边界|Limits of this answer)\s*\*\*\s*[:：]?\s*/i;

/** number the sources by first use in `text`; known numbers (stored refs) win */
export function numbering(text: string, sources: Src[]): Src[] {
  const byTag = new Map(sources.map((s) => [s.tag, s]));
  const out: Src[] = [];
  for (const [, n] of text.matchAll(/\[M(\d+)\]/g)) {
    const s = byTag.get(`M${n}`);
    if (s && !out.some((r) => r.tag === s.tag)) out.push({ ...s, n: s.n ?? out.length + 1 });
  }
  return out;
}

export function renderAnswer(text: string, sources: Src[], opts: { map?: boolean } = {}): string {
  // notes the model sometimes leaves about its own citations, e.g. "[M1 对应…此处引用 M3]"
  text = text.replace(/\s*[\[［](?!M\d+[\]］])[^\]］\n]*?(?:\bM\d+\b|tag|source|引用|出处|标签|对应|书单|列表)[^\]］\n]*[\]］]/gi, '');
  const refs = numbering(text, sources);
  const byTag = new Map(refs.map((r) => [r.tag, r]));
  const cite = (html: string, used?: Set<number>) =>
    html.replace(/\[M(\d+)\]/g, (_m, n) => {
      const r = byTag.get(`M${n}`);
      if (!r) return '';
      used?.add(r.n!);
      return `<sup class="ans__cite"><a href="${escapeHtml(r.url)}" target="_blank" rel="noopener" title="${escapeHtml(r.title)}">${r.n}</a></sup>`;
    });
  const srcLine = (used: Set<number>) =>
    used.size
      ? `<p class="ans__src">${say({ en: 'Sources', zh: '出处' })} ${[...used].sort((a, b) => a - b).map((n) => {
          const r = refs.find((x) => x.n === n)!;
          return `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener" title="${escapeHtml(r.title)}">${n}</a>`;
        }).join(' ')}</p>`
      : '';

  const lines = text.replace(/\r/g, '').split('\n');
  let html = '';
  // the conclusion
  const leadAt = lines.findIndex((l) => l.trim());
  if (leadAt >= 0 && lines[leadAt].trim().startsWith('>')) {
    html += `<p class="ans__lead">${cite(inline(lines[leadAt].replace(/^\s*>\s*/, '')))}</p>`;
    lines.splice(leadAt, 1);
  }
  if (opts.map) html += '<div class="ans__map" data-ans-map></div>';

  // sections
  type Sec = { head?: string; ai: boolean; body: string[] };
  const secs: Sec[] = [{ ai: false, body: [] }];
  let limits = '';
  for (const l of lines) {
    const h = l.match(/^\s*#{2,4}\s+(.+)$/);
    if (h) { secs.push({ head: h[1].replace(AI_INFERENCE, ''), ai: AI_INFERENCE.test(h[1]), body: [] }); continue; }
    if (LIMITS.test(l.trim())) { limits = l.trim().replace(LIMITS, ''); continue; }
    secs[secs.length - 1].body.push(l);
  }
  for (const s of secs) {
    const body = s.body.join('\n').trim();
    if (!s.head && !body) continue;
    const used = new Set<number>();
    const inner = cite(renderMarkdown(body), used);
    html += `<section class="ans__sec${s.ai ? ' is-ai' : ''}">`
      + (s.head ? `<h3>${cite(inline(s.head))}${s.ai ? ` <span class="ans__ai">${say({ en: 'AI inference', zh: 'AI推演' })}</span>` : ''}</h3>` : '')
      + inner + srcLine(used) + '</section>';
  }
  if (limits) html += `<p class="ans__limits"><b>${say({ en: 'Limits of this answer', zh: '这个回答的边界' })}</b> ${cite(inline(limits))}</p>`;

  const real = refs.filter((r) => r.type !== 'page');
  if (refs.length) {
    html += `<details class="ans__refs"><summary>${say({ en: `Back to the ${refs.length} sources`, zh: `回到 ${refs.length} 份原文` })}</summary><ol>`
      + refs.map((r) => `<li value="${r.n}"><span class="ans__type">${say(TYPE[r.type] ?? TYPE.page)}</span> <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.title)}</a>${r.by ? ` <span class="ans__by">${escapeHtml(r.by)}</span>` : ''}</li>`).join('')
      + '</ol></details>';
  }
  void real;
  return html;
}
