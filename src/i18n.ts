// UI strings in both languages. Pages render both; CSS shows the active one
// (html[data-lang]), toggled by the 太极 in the top-right and remembered in localStorage.
export type Text = { en: string; zh: string };

export const t = {
  greeting: { en: "hello, i'm", zh: '你好，我是' },
  close: { en: 'Back home', zh: '回到首页' },
  backToPlate: { en: 'back to the plate', zh: '回到罗盘' },
  copy: { en: 'copy', zh: '复制' },
  copied: { en: 'copied', zh: '已复制' },
  toggle: { en: '中文', zh: 'English' },
  empty: { en: 'Nothing here yet.', zh: '尚待书写。' },
  minRead: { en: 'min read', zh: '分钟' },
  visit: { en: 'visit', zh: '前往' },
  lost: { en: 'lost', zh: '迷途' },
  notFound: { en: "This page has wandered off.", zh: '这一页好像走丢了。' },
  chatTitle: { en: 'chat with Zack', zh: '与 Zack 聊聊' },
  chatSub: { en: 'an AI version of me, so it can get things wrong', zh: '我的 AI 分身，难免会说错' },
  chatOften: { en: 'people often ask', zh: '大家常问' },
  chatPlaceholder: { en: 'ask me anything…', zh: '随便问…' },
  chatReset: { en: 'start over', zh: '重新开始' },
  chatOpen: { en: 'Chat with my AI', zh: '和我的 AI 聊聊' },
  chatOffline: {
    en: "The chat isn't connected yet — check back soon.",
    zh: '聊天还没有接通，稍后再来吧。',
  },
  oracleNote: {
    en: 'A new hexagram each day, the same for everyone. Read it as a prompt for reflection, not a forecast.',
    zh: '每天一卦，人人相同。权当一次静心的提示，而非预言。',
  },
  chatError: { en: 'Something went wrong. Please try again.', zh: '出了点问题，请再试一次。' },
  chatQuota: {
    en: "I've talked a lot today and used up my free quota — come back tomorrow?",
    zh: '今天聊得有点多，免费额度用完了，明天再来吧。',
  },
} satisfies Record<string, Text>;

export const dateText = (d: Date, style: 'short' | 'long' = 'short'): Text => ({
  en: d.toLocaleDateString('en-US', { year: 'numeric', month: style === 'long' ? 'long' : 'short', day: 'numeric', timeZone: 'UTC' }),
  zh: `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`,
});
