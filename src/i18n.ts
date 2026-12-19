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
  asksIntro: {
    en: "Stuck on something? Ask me. An AI version of me answers from what I've written on this site, and lists the pages it drew on.",
    zh: '卡住的时候，问问我。回答由我的 AI 分身根据这个网站上的内容整理，并列出出处。',
  },
  asksPublic: {
    en: "Questions are anonymous — I don't record who asked. I read every one and publish some below, so only write what you'd say in public.",
    zh: '提问不记名，我不记录是谁问的。每个问题我都会看，挑一些公开在下面，所以请只写愿意公开说的话。',
  },
  askPlaceholder: { en: 'What would you like to ask?', zh: '想问什么？' },
  askSubmit: { en: 'ask', zh: '提问' },
  askAgain: { en: 'ask another', zh: '再问一个' },
  askSaved: { en: "Got it — I'll read it, and may publish it below.", zh: '收到。我会看，可能会把它公开在下面。' },
  askAiNote: { en: 'Answers are written by AI, not by me in person, and can be wrong.', zh: '回答由 AI 生成，不是我本人回复，难免会出错。' },
  asksOthers: { en: 'What others asked', zh: '别人在问什么' },
  asksNone: { en: 'Nothing published yet — yours could be the first.', zh: '还没有公开的问答，你的可能是第一个。' },
  asksLoadError: { en: "Couldn't load the questions right now.", zh: '暂时加载不了问答列表。' },
} satisfies Record<string, Text>;

export const dateText = (d: Date, style: 'short' | 'long' = 'short'): Text => ({
  en: d.toLocaleDateString('en-US', { year: 'numeric', month: style === 'long' ? 'long' : 'short', day: 'numeric', timeZone: 'UTC' }),
  zh: `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`,
});
