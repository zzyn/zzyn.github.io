import { config, fields, collection, singleton } from '@keystatic/core';

// Keystatic admin: run `pnpm dev` and open http://localhost:4321/keystatic
// Edits are written straight into src/content as Markdown — commit & push to publish.
export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: '法天贵真' },
    navigation: { Content: ['posts'], Pages: ['about'] },
  },
  collections: {
    posts: collection({
      label: 'Posts',
      path: 'src/content/posts/*',
      slugField: 'title',
      format: { contentField: 'content' },
      entryLayout: 'content',
      columns: ['title', 'date'],
      schema: {
        title: fields.slug({
          name: { label: 'Title' },
          slug: { label: 'Slug', description: '用于 URL，例如 my-first-post（建议英文）' },
        }),
        date: fields.date({
          label: 'Date',
          defaultValue: { kind: 'today' },
          validation: { isRequired: true },
        }),
        tags: fields.array(fields.text({ label: 'Tag' }), {
          label: 'Tags',
          itemLabel: (props) => props.value,
        }),
        categories: fields.array(fields.text({ label: 'Category' }), {
          label: 'Categories',
          itemLabel: (props) => props.value,
        }),
        draft: fields.checkbox({
          label: 'Draft',
          description: 'Drafts show up in `pnpm dev` but are left out of the published site.',
          defaultValue: false,
        }),
        content: fields.markdoc({
          label: 'Content',
          extension: 'md',
          options: { image: { directory: 'public/img/posts', publicPath: '/img/posts/' } },
        }),
      },
    }),
  },
  singletons: {
    about: singleton({
      label: 'About',
      path: 'src/content/pages/about',
      format: { contentField: 'content' },
      entryLayout: 'content',
      schema: {
        title: fields.text({ label: 'Title', validation: { isRequired: true } }),
        subtitle: fields.text({ label: 'Subtitle' }),
        content: fields.markdoc({ label: 'Content', extension: 'md' }),
      },
    }),
  },
});
