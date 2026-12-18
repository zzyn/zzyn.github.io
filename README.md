# zzyn.github.io

法天贵真 — personal blog built with [Astro](https://astro.build), with [Keystatic](https://keystatic.com) as a local CMS.

## Develop

```sh
pnpm install
pnpm dev     # site at http://localhost:4321, CMS at http://localhost:4321/keystatic
pnpm build   # static output in dist/
```

## Writing

- Use the Keystatic admin at `/keystatic` (dev only), or edit Markdown in `src/content/posts/` directly.
- Front matter: `title`, `date`, optional `tags`, `categories`, `draft`.
- Post URLs are `/YYYY/MM/DD/<file-name>/`.
- Images uploaded in Keystatic land in `public/img/posts/`.
- Site settings (name, nav, links, Disqus, analytics) live in `src/site.config.ts`.

## Deploy

Pushing to `master` runs `.github/workflows/deploy.yml`, which builds and publishes to GitHub Pages.
In the repo settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
