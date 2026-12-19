// Travel is private: the data and photos live in Workers KV (binding TRAVEL), not in the public
// site or repo, and are handed out only with a pass obtained by entering the password.
//
//   POST /travel/unlock      {password}            → {token, exp}   (10 tries per IP per day)
//   GET  /travel/data        Authorization: Bearer → the travel list (JSON)
//   GET  /travel/photo/:name?t=<token>             → a photo (images can't send headers)
//   PUT  /admin/travel/:key  Authorization: Bearer ADMIN_TOKEN — upload ("data" or "photo:<name>")
//
// The pass is an HMAC over its expiry, keyed with the password itself, so changing the password
// (cf workers secrets update TRAVEL_PASSWORD) invalidates every pass already given out.

export interface KV {
  get(key: string, type: 'text'): Promise<string | null>;
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  getWithMetadata<M>(key: string, type: 'arrayBuffer'): Promise<{ value: ArrayBuffer | null; metadata: M | null }>;
  put(key: string, value: string | ArrayBuffer, opts?: { metadata?: unknown; expirationTtl?: number }): Promise<void>;
}
type Env = { TRAVEL?: KV; TRAVEL_PASSWORD?: string; ADMIN_TOKEN?: string };
type Json = (status: number, body: unknown, extra?: Record<string, string>) => Response;

const DAYS = 30;
const TRIES = 10;
const enc = new TextEncoder();
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function sign(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(`travel|${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function valid(env: Env, token: string | null) {
  if (!token || !env.TRAVEL_PASSWORD) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return same(sig, await sign(env.TRAVEL_PASSWORD, exp));
}

export async function handleTravel(request: Request, path: string, env: Env, json: Json, cors: Record<string, string>): Promise<Response | null> {
  if (!path.startsWith('/travel') && !path.startsWith('/admin/travel')) return null;
  if (!env.TRAVEL || !env.TRAVEL_PASSWORD) return json(503, { error: 'travel is not set up' });
  const ip = request.headers.get('cf-connecting-ip') ?? 'anon';

  if (path === '/travel/unlock' && request.method === 'POST') {
    const day = new Date().toISOString().slice(0, 10);
    const triesKey = `tries:${day}:${await sign(env.TRAVEL_PASSWORD, ip)}`;
    const tries = Number((await env.TRAVEL.get(triesKey, 'text')) ?? 0);
    if (tries >= TRIES) return json(429, { error: 'too many tries, come back tomorrow' });
    const body = (await request.json().catch(() => ({}))) as { password?: unknown };
    const pw = typeof body.password === 'string' ? body.password.trim() : '';
    if (!same(pw, env.TRAVEL_PASSWORD)) {
      await env.TRAVEL.put(triesKey, String(tries + 1), { expirationTtl: 60 * 60 * 26 });
      return json(401, { error: 'wrong password', left: TRIES - tries - 1 });
    }
    const exp = String(Math.floor(Date.now() / 1000) + DAYS * 86400);
    return json(200, { token: `${exp}.${await sign(env.TRAVEL_PASSWORD, exp)}`, exp: Number(exp) });
  }

  if (path === '/travel/data' && request.method === 'GET') {
    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!(await valid(env, token))) return json(401, { error: 'locked' });
    const data = await env.TRAVEL.get('data', 'text');
    return new Response(data ?? '{"places":[]}', { headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'private, no-store' } });
  }

  const photo = path.match(/^\/travel\/photo\/([\w.-]+)$/);
  if (photo && request.method === 'GET') {
    if (!(await valid(env, new URL(request.url).searchParams.get('t')))) return new Response('locked', { status: 401 });
    const { value, metadata } = await env.TRAVEL.getWithMetadata<{ type?: string }>(`photo:${photo[1]}`, 'arrayBuffer');
    if (!value) return new Response('not found', { status: 404 });
    return new Response(value, { headers: { 'content-type': metadata?.type ?? 'image/jpeg', 'cache-control': 'private, max-age=86400' } });
  }

  const upload = path.match(/^\/admin\/travel\/(data|photo:[\w.-]+)$/);
  if (upload && request.method === 'PUT') {
    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!env.ADMIN_TOKEN || !same(token, env.ADMIN_TOKEN)) return json(401, { error: 'unauthorized' });
    const key = upload[1];
    const value = await request.arrayBuffer();
    if (value.byteLength > 20 * 1024 * 1024) return json(413, { error: 'too large' });
    await env.TRAVEL.put(key, key === 'data' ? new TextDecoder().decode(value) : value, { metadata: { type: request.headers.get('content-type') ?? 'image/jpeg' } });
    return json(200, { ok: true, key, bytes: value.byteLength });
  }

  return json(404, { error: 'not found' });
}
