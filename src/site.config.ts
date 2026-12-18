// Site-wide settings. Most content (profile, sections, chat prompts) lives in
// src/content and is edited through Keystatic — run `pnpm dev`, open /keystatic.
export const site = {
  title: 'Zack Zou',
  url: 'https://zzyn.github.io',

  // Chat: the public URL of the Cloudflare Worker in chat-worker/ (DeepSeek behind it),
  // e.g. 'https://zzyn-chat.<you>.workers.dev'. Can also come from PUBLIC_CHAT_ENDPOINT.
  // Leave empty to show the chat as "not connected yet".
  chatEndpoint: (import.meta.env.PUBLIC_CHAT_ENDPOINT as string | undefined) || '',

  googleAnalytics: '', // e.g. 'G-XXXXXXX'; leave blank to disable
};

// The six sections, in menu order. `trigram` is the index in the astrolabe ring
// (先天八卦: 0 乾 · 1 兑 · 2 离 · 3 震 · 4 巽 · 5 坎 · 6 艮 · 7 坤).
export const sections = [
  { id: 'socials', en: 'socials', zh: '社交', trigram: 1 },
  { id: 'takes', en: 'takes', zh: '观点', trigram: 3 },
  { id: 'projects', en: 'projects', zh: '项目', trigram: 0 },
  { id: 'writings', en: 'writings', zh: '文章', trigram: 2 },
  { id: 'journey', en: 'journey', zh: '历程', trigram: 4 },
  { id: 'recs', en: 'recs', zh: '推荐', trigram: 7 },
] as const;

export type SectionId = (typeof sections)[number]['id'];
