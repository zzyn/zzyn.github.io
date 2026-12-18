import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, postPath, excerpt } from '../lib/posts';
import { site } from '../site.config';

// Kept at /atom.xml so existing subscribers keep working (the feed itself is RSS 2.0).
export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: site.title,
    description: site.tagline,
    site: context.site ?? site.url,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      link: postPath(post),
      description: excerpt(post, 300),
      categories: [...post.data.categories, ...post.data.tags],
    })),
  });
}
