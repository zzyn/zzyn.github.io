// Browser side of the 奇门 chart: fills the home plate's 奇门 ring and the 观象 page's
// 九宫 board with the chart for the current 时辰, and refreshes when the hour turns.
import { qimen, type Chart } from './qimen';

const short = (stars: string[]) => (stars.length > 1 ? stars[0] + stars.slice(1).map((s) => s.slice(1)).join('') : stars[0]);

function swapText(el: Element | null, text: string) {
  if (!el || el.textContent === text) return;
  el.classList.add('is-swapping');
  setTimeout(() => { el.textContent = text; el.classList.remove('is-swapping'); }, 350);
}

/** the plate's 奇门 ring: one sector per outer palace */
export function renderPlate(root: ParentNode, c: Chart) {
  root.querySelectorAll<SVGGElement>('.qimen-sector').forEach((g) => {
    const p = c.palaces[Number(g.dataset.palace)];
    swapText(g.querySelector('[data-star]'), short(p.stars));
    swapText(g.querySelector('[data-door]'), p.door ?? '');
    swapText(g.querySelector('[data-god]'), p.god ?? '');
    g.classList.toggle('is-zhifu', p.god === '值符');
  });
}

export const summary = (c: Chart) =>
  `${c.pillars.year}年 ${c.pillars.month}月 ${c.pillars.day}日 ${c.pillars.hour}时 · ${c.term}${c.yuan} · ${c.yang ? '阳' : '阴'}遁${c.ju}局`;

/** the 观象 page's 九宫 board (south up) */
export function renderBoard(root: HTMLElement, c: Chart) {
  const bj = new Date(c.time.getTime() + 8 * 3600000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const set = (sel: string, text: string) => { const el = root.querySelector(sel); if (el) el.textContent = text; };
  set('[data-qm-time]', `北京时间 ${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())}`);
  set('[data-qm-pillars]', `${c.pillars.year}年 · ${c.pillars.month}月 · ${c.pillars.day}日 · ${c.pillars.hour}时`);
  set('[data-qm-ju]', `${c.term}${c.yuan} · ${c.yang ? '阳' : '阴'}遁${'一二三四五六七八九'[c.ju - 1]}局 · 旬首${c.xun} · 值符${c.zhiFu} · 值使${c.zhiShi}`);
  root.querySelectorAll<HTMLElement>('[data-cell]').forEach((cell) => {
    const p = c.palaces[Number(cell.dataset.cell)];
    const q = (k: string) => cell.querySelector(`[data-${k}]`)!;
    if (p.palace === 5) { q('earth').textContent = p.earth.join(''); return; }
    q('god').textContent = p.god ?? '';
    q('heaven').textContent = p.heaven.join('');
    q('earth').textContent = p.earth.join('');
    q('star').textContent = short(p.stars);
    q('door').textContent = p.door ?? '';
    cell.classList.toggle('is-zhifu', p.god === '值符');
    cell.classList.toggle('is-zhishi', p.door === c.zhiShi);
  });
  root.classList.add('is-ready');
}

/** run `draw` now and again whenever the 时辰 changes; returns a stop function */
export function everyHour(draw: (c: Chart) => void) {
  let last = '';
  const tick = () => {
    const c = qimen(new Date());
    const key = c.pillars.day + c.pillars.hour;
    if (key !== last) { last = key; draw(c); }
  };
  tick();
  const id = setInterval(tick, 30000);
  return () => clearInterval(id);
}
