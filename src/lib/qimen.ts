// 时家奇门 (转盘), 拆补法, Beijing time. Pure functions — used by the home plate and the
// 观象 page, both computed in the browser so the chart follows the clock.
//
// Steps: solar longitude → 节气 → 阴阳遁; the day's 符头 → 上/中/下元 → 局数;
// 地盘 三奇六仪 from the 局 palace; the hour's 旬首 → 值符 star and 值使 door;
// 天盘 stars turn so 值符 sits over the hour stem; 值使 walks the hour count;
// 八神 start from 值符 (阳遁 clockwise, 阴遁 anticlockwise). 天禽 lodges in 坤.

export const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');
export const TERMS = '冬至 小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪'.split(' ');
const YUAN = ['上元', '中元', '下元'];

// 局数 per 节气 (上/中/下元): 冬至惊蛰一七四，小寒二八五，大寒春分三九六，立春八五二，
// 雨水九六三，清明立夏四一七，谷雨小满五二八，芒种六三九；夏至白露九三六，小暑八二五，
// 大暑秋分七一四，立秋二五八，处暑一四七，霜降小雪五八二，寒露立冬六九三，大雪四七一。
const JU: number[][] = [
  [1, 7, 4], [2, 8, 5], [3, 9, 6], [8, 5, 2], [9, 6, 3], [1, 7, 4],
  [3, 9, 6], [4, 1, 7], [5, 2, 8], [4, 1, 7], [5, 2, 8], [6, 3, 9],
  [9, 3, 6], [8, 2, 5], [7, 1, 4], [2, 5, 8], [1, 4, 7], [9, 3, 6],
  [7, 1, 4], [6, 9, 3], [5, 8, 2], [6, 9, 3], [5, 8, 2], [4, 7, 1],
];

// 三奇六仪 in laying order
const QIYI = '戊己庚辛壬癸丁丙乙'.split('');
const XUN_YI = '戊己庚辛壬癸'.split(''); // 甲子戊 甲戌己 甲申庚 甲午辛 甲辰壬 甲寅癸

// The eight outer palaces, clockwise on a south-up chart, starting at 坎.
export const RING = [1, 8, 3, 4, 9, 2, 7, 6];
export const PALACE_NAME: Record<number, string> = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 5: '中', 6: '乾', 7: '兑', 8: '艮', 9: '离' };
const STAR_HOME: Record<number, string> = { 1: '天蓬', 2: '天芮', 3: '天冲', 4: '天辅', 5: '天禽', 6: '天心', 7: '天柱', 8: '天任', 9: '天英' };
const DOOR_HOME: Record<number, string> = { 1: '休门', 2: '死门', 3: '伤门', 4: '杜门', 5: '死门', 6: '开门', 7: '惊门', 8: '生门', 9: '景门' };
const GODS = ['值符', '螣蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'];

const mod = (n: number, m: number) => ((n % m) + m) % m;
const deg = Math.PI / 180;
const ring = (p: number) => RING.indexOf(p === 5 ? 2 : p);

/** apparent solar longitude in degrees (Meeus, low precision: ~0.01°, i.e. within ~15 minutes) */
export function solarLongitude(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5 + 69 / 86400; // ≈ TT
  const T = (jd - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * deg;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * deg;
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(omega), 360);
}

/** index 0…59 of the 干支 with this stem and branch */
const ganzhi = (stem: number, branch: number) => {
  for (let n = 0; n < 60; n++) if (n % 10 === stem && n % 12 === branch) return n;
  return 0;
};
export const gzName = (n: number) => STEMS[n % 10] + BRANCHES[n % 12];

export type Palace = { palace: number; name: string; earth: string[]; heaven: string[]; stars: string[]; door?: string; god?: string };
export type Chart = {
  time: Date;
  pillars: { year: string; month: string; day: string; hour: string };
  term: string;
  yang: boolean;
  yuan: string;
  ju: number;
  xun: string; // e.g. 甲子(戊)
  zhiFu: string; // 值符 star
  zhiShi: string; // 值使 door
  palaces: Palace[]; // index by palace number (1…9)
};

export function qimen(now: Date = new Date()): Chart {
  // Beijing wall-clock fields
  const bj = new Date(now.getTime() + 8 * 3600000);
  const Y = bj.getUTCFullYear(), Mo = bj.getUTCMonth() + 1, h = bj.getUTCHours();
  let days = Math.floor(bj.getTime() / 86400000);
  if (h === 23) days += 1; // 子时 starts the next day at 23:00

  const lon = solarLongitude(now);
  const term = Math.floor(mod(lon - 270, 360) / 15); // 0 = 冬至
  const yang = term < 12;

  // 四柱
  const dayGz = mod(days + 2440588 + 49, 60);
  const dayStem = dayGz % 10;
  const hourBranch = Math.floor((h + 1) / 2) % 12;
  const hourGz = ganzhi(mod(dayStem * 2 + hourBranch, 10), hourBranch);
  const yearNum = Mo <= 2 && lon >= 270 && lon < 315 ? Y - 1 : Y; // the year turns at 立春
  const yearGz = mod(yearNum - 4, 60);
  const monthBranch = mod(Math.floor(mod(lon - 315, 360) / 30) + 2, 12); // 寅月 from 立春
  const monthGz = ganzhi(mod((yearGz % 10) * 2 + 2 + mod(monthBranch - 2, 12), 10), monthBranch);

  // 元 from the 符头 (the latest 甲 or 己 day)
  const fuTou = mod(dayGz - (dayStem % 5), 60);
  const b = fuTou % 12;
  const yuan = [0, 6, 3, 9].includes(b) ? 0 : [2, 8, 5, 11].includes(b) ? 1 : 2;
  const ju = JU[term][yuan];

  // 地盘: 戊 at the 局 palace, then 阳遁 forward / 阴遁 backward through 1…9
  const earth: Record<number, string> = {};
  QIYI.forEach((s, i) => { earth[mod(ju - 1 + (yang ? i : -i), 9) + 1] = s; });
  const palaceOf = (stem: string) => Number(Object.keys(earth).find((p) => earth[+p] === stem));

  // 旬首, 值符, 值使
  const xunIndex = Math.floor(hourGz / 10);
  const yi = XUN_YI[xunIndex];
  const fuPalace = palaceOf(yi);
  const zhiFu = STAR_HOME[fuPalace];
  const zhiShi = DOOR_HOME[fuPalace];

  // 天盘: the 值符 star goes to the palace of the hour stem (甲 hides under its 旬首 仪)
  const hourStem = STEMS[hourGz % 10];
  const target = palaceOf(hourStem === '甲' ? yi : hourStem);
  const starShift = ring(target) - ring(fuPalace);

  // 人盘: 值使 walks one palace per hour from the 旬首 hour, 1…9 in order (阴遁 backwards)
  const steps = hourGz - xunIndex * 10;
  const doorAt = mod(fuPalace - 1 + (yang ? steps : -steps), 9) + 1;
  const doorShift = ring(doorAt) - ring(fuPalace);

  const palaces: Palace[] = [];
  for (let p = 1; p <= 9; p++) palaces[p] = { palace: p, name: PALACE_NAME[p], earth: [earth[p]], heaven: [], stars: [] };
  palaces[2].earth.push(earth[5]); // 中五 lodges in 坤

  for (let i = 0; i < 8; i++) {
    const home = RING[i];
    const to = RING[mod(i + starShift, 8)];
    palaces[to].stars.push(STAR_HOME[home]);
    palaces[to].heaven.push(earth[home]);
    if (home === 2) { palaces[to].stars.push('天禽'); palaces[to].heaven.push(earth[5]); } // 禽 travels with 芮

    palaces[RING[mod(i + doorShift, 8)]].door = DOOR_HOME[home];
  }

  // 神盘: 值符 sits with the 值符 star
  const start = ring(target);
  GODS.forEach((g, i) => { palaces[RING[mod(start + (yang ? i : -i), 8)]].god = g; });

  return {
    time: now,
    pillars: { year: gzName(yearGz), month: gzName(monthGz), day: gzName(dayGz), hour: gzName(hourGz) },
    term: TERMS[term],
    yang,
    yuan: YUAN[yuan],
    ju,
    xun: `甲${BRANCHES[(xunIndex * 10) % 12]}(${yi})`,
    zhiFu: fuPalace === 5 ? '天禽' : zhiFu,
    zhiShi,
    palaces,
  };
}
