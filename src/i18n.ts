// UI strings in both languages. The page renders both; CSS shows the active one
// (html[data-lang="en" | "zh"]), toggled by the 太极 button and remembered in localStorage.
export type Lang = 'en' | 'zh';
export type Text = { en: string; zh: string };

export const t = {
  greeting: { en: "hello, i'm", zh: '你好，这里是' },
  writings: { en: 'writings', zh: '文章' },
  categories: { en: 'categories', zh: '分类' },
  tags: { en: 'tags', zh: '标签' },
  about: { en: 'about', zh: '关于' },
  lost: { en: 'lost', zh: '迷途' },
  more: { en: 'more writings', zh: '更多文章' },
  comments: { en: 'comments', zh: '评论' },
  newer: { en: '← newer', zh: '← 较新' },
  older: { en: 'older →', zh: '较早 →' },
  draft: { en: 'draft', zh: '草稿' },
  empty: { en: 'Nothing here yet.', zh: '尚无内容。' },
  notFound: {
    en: "The page you're looking for has wandered off.",
    zh: '这一页好像走丢了。',
  },
  home: { en: 'Head back home', zh: '回到首页' },
  toggle: { en: '切换到中文', zh: 'Switch to English' },
} satisfies Record<string, Text>;

export const numerals: Record<Lang, string[]> = {
  en: ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'],
  zh: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'],
};

export const readTime = (min: number): Text => ({ en: `${min} min read`, zh: `约 ${min} 分钟` });

export const dateText = (d: Date, long = false): Text => ({
  en: d.toLocaleDateString('en-US', { year: 'numeric', month: long ? 'long' : 'short', day: 'numeric', timeZone: 'UTC' }),
  zh: `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`,
});
