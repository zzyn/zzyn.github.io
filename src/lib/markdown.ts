// Markdown for AI answers (chat panel and the asks page).

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** inline Markdown: **bold**, *italic*, `code`, [links](https://…) — escapes HTML first */
export const inline = (s: string) =>
    escapeHtml(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((?:&lt;)?((?:https?:\/\/|mailto:|\/)[^\s)&]+(?:&amp;[^\s)&]+)*)(?:&gt;)?\)/g, (_m, text, url) => {
        const external = !url.startsWith('/');
        return `<a href="${url}"${external ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
      });

/** A deliberately small Markdown subset: paragraphs, bullet lists, **bold**, *italic*, `code`, [links](https://…). */
export function renderMarkdown(src: string): string {
  return src
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      // a block may mix plain lines and a list (e.g. "Sources:" then bullets): group the runs
      const isItem = (l: string) => /^\s*([-*]|\d+\.)\s+/.test(l);
      const runs: { list: boolean; lines: string[] }[] = [];
      for (const l of block.split('\n')) {
        const list = isItem(l);
        if (runs.length && runs[runs.length - 1].list === list) runs[runs.length - 1].lines.push(l);
        else runs.push({ list, lines: [l] });
      }
      return runs
        .map((r) => r.list
          ? `<ul>${r.lines.map((l) => `<li>${inline(l.replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`).join('')}</ul>`
          : `<p>${r.lines.map(inline).join('<br>')}</p>`)
        .join('');
    })
    .join('');
}
