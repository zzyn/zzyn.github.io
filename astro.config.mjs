// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

// Keystatic's admin UI needs a server, while GitHub Pages only hosts static files.
// So the CMS is mounted in `astro dev` only; `astro build` stays fully static.
const isDev = process.argv.includes('dev');

export default defineConfig({
  site: 'https://zzyn.github.io',
  // the daily hexagram page was first published as /oracle/
  redirects: { '/oracle': '/signs', '/takes': '/asks' },
  integrations: [react(), ...(isDev ? [keystatic()] : [])],
  markdown: {
    shikiConfig: { theme: 'css-variables' },
  },
  vite: {
    css: { preprocessorOptions: { scss: { api: 'modern-compiler' } } },
  },
});
