# zzyn.github.io

Personal site of Zack Zou: a dark landing page with a slowly turning astrolabe, six sections
(socials · takes · projects · writings · journey · recs), an English/中文 switch on the 太极
in the top-right, and a chat with an AI version of me (a Cloudflare Worker on Workers AI).

Built with [Astro](https://astro.build); content edited with [Keystatic](https://keystatic.com).

## Develop

```sh
pnpm install
pnpm dev     # site at http://localhost:4321, CMS at http://localhost:4321/keystatic
pnpm build   # static output in dist/
```

## Content

Everything lives in `src/content/` and is easiest to edit in Keystatic (`/keystatic`, dev only):

| What | Where |
|---|---|
| Name, tagline, bio, notes for the AI | `profile.yaml` |
| Social links | `socials.yaml` |
| Chat greeting + suggested questions | `chat.yaml` |
| Takes, projects, journey, recs | `takes/`, `projects/`, `journey/`, `recs/` (one YAML file each) |
| Writings | `writings/*.md` — either a body (published at `/writings/<slug>/`) or an external `url` |

Section names, order and their trigrams are in `src/site.config.ts`.

## Chat

`chat-worker/` is a Cloudflare Worker that:

- reads the site's own content from `https://zzyn.github.io/ai/context.txt` (generated at build time),
- answers with **Workers AI** (`@cf/qwen/qwen3.8-27b`, free daily quota, no API key) and streams the reply back;
  set `CHAT_PROVIDER` to `"deepseek"` and add the `DEEPSEEK_API_KEY` secret to use DeepSeek's API instead,
- only accepts requests from the origins in `ALLOWED_ORIGINS`, and rate-limits per IP.

It is managed with [`cf`](https://developers.cloudflare.com/cf/), Cloudflare's CLI; its typed
config is `chat-worker/cloudflare.config.ts` (model, API base, allowed origins, rate limit).

```sh
cd chat-worker
pnpm install
pnpm exec cf auth login        # approve in the browser
pnpm deploy                    # cf deploy → https://zzyn-chat.<subdomain>.workers.dev
# only if switching to DeepSeek — set the key without it landing in shell history:
read -s K && pnpm exec cf workers secrets update DEEPSEEK_API_KEY --worker zzyn-chat --text "$K"; unset K
```

`chatEndpoint` in `src/site.config.ts` points the site at the deployed Worker.

## Deploy

Pushing to `master` runs `.github/workflows/deploy.yml`, which builds and publishes to GitHub Pages.
