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

// The eight sections, in menu order — one for each trigram, which is also the section's
// mark in the menu and on the plate (0 乾 · 1 兑 · 2 离 · 3 震 · 4 巽 · 5 坎 · 6 艮 · 7 坤).
export const sections = [
  { id: 'about', en: 'about', zh: '关于', trigram: 6 },
  { id: 'socials', en: 'socials', zh: '社交', trigram: 1 },
  { id: 'takes', en: 'takes', zh: '观点', trigram: 3 },
  { id: 'projects', en: 'projects', zh: '项目', trigram: 0 },
  { id: 'writings', en: 'writings', zh: '文章', trigram: 2 },
  { id: 'journey', en: 'journey', zh: '历程', trigram: 5 }, // 坎: 水洊至，行有尚
  { id: 'recs', en: 'recs', zh: '推荐', trigram: 7 },
  { id: 'signs', en: 'signs', zh: '观象', trigram: 4 }, // 巽: 无所不入，重巽以申命
] as const;

export type SectionId = (typeof sections)[number]['id'];
