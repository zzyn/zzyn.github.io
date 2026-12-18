// Thumbnails and titles for recommended videos. YouTube thumbnails come straight from the
// video id; Bilibili's are looked up once at build time (and simply left out if that fails).

export type VideoInfo = { thumb: string; title?: string; author?: string };

export function youtubeId(url: string): string | undefined {
  const m = url.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m?.[1];
}

export function bilibiliId(url: string): string | undefined {
  return url.match(/(BV[0-9A-Za-z]{10})/)?.[1];
}

const cache = new Map<string, Promise<VideoInfo>>();

async function bilibili(bvid: string): Promise<VideoInfo> {
  try {
    const res = await fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`, {
      headers: { 'user-agent': 'Mozilla/5.0', referer: 'https://www.bilibili.com/' },
      signal: AbortSignal.timeout(8000),
    });
    const j = await res.json();
    if (j?.code !== 0) return { thumb: '' };
    return { thumb: String(j.data.pic ?? '').replace(/^http:/, 'https:'), title: j.data.title, author: j.data.owner?.name };
  } catch {
    return { thumb: '' };
  }
}

export function videoInfo(platform: string, url: string): Promise<VideoInfo> {
  const key = `${platform}:${url}`;
  if (!cache.has(key)) {
    if (platform === 'youtube') {
      const id = youtubeId(url);
      cache.set(key, Promise.resolve({ thumb: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '' }));
    } else {
      const id = bilibiliId(url);
      cache.set(key, id ? bilibili(id) : Promise.resolve({ thumb: '' }));
    }
  }
  return cache.get(key)!;
}
