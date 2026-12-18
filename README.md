# zzyn.github.io

Personal site of Zack Zou: a dark landing page with a slowly turning astrolabe, six sections
(socials · takes · projects · writings · journey · recs), an English/中文 switch on the 太极
in the top-right, and a chat with an AI version of me (DeepSeek, via a Cloudflare Worker).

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

## Chat (DeepSeek)

The browser never sees the API key. `chat-worker/` is a Cloudflare Worker that:

- reads the site's own content from `https://zzyn.github.io/ai/context.txt` (generated at build time),
- calls the DeepSeek chat API with it as context, and streams the answer back,
- only accepts requests from the origins in `ALLOWED_ORIGINS`, and rate-limits per IP.

Deploy it once:

```sh
cd chat-worker
pnpm install
npx wrangler login
npx wrangler secret put DEEPSEEK_API_KEY     # paste your DeepSeek key
npx wrangler deploy                          # prints https://zzyn-chat.<you>.workers.dev
```

Then set `chatEndpoint` in `src/site.config.ts` to that URL (or build with
`PUBLIC_CHAT_ENDPOINT=...`), commit and push. Model and API base are vars in `chat-worker/wrangler.toml`.

## Deploy

Pushing to `master` runs `.github/workflows/deploy.yml`, which builds and publishes to GitHub Pages.
