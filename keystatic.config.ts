import { config, fields, collection, singleton } from '@keystatic/core';

// Keystatic admin: run `pnpm dev` and open http://localhost:4321/keystatic
// Edits are written into src/content — commit & push to publish.

const bilingual = (label: string, multiline = false) =>
  fields.object(
    {
      en: fields.text({ label: `${label} · English`, multiline }),
      zh: fields.text({ label: `${label} · 中文`, multiline }),
    },
    { label, layout: [6, 6] },
  );

// row on the asks page's materials map; "auto" lets the site guess from the text
const topic = fields.select({
  label: 'Topic',
  description: 'Row on the asks page map. Auto guesses from the text.',
  options: [
    { label: 'Auto', value: '' },
    { label: 'AI', value: 'ai' },
    { label: 'Engineering', value: 'eng' },
    { label: 'Business & growth', value: 'biz' },
    { label: 'Dao & the arts', value: 'dao' },
    { label: 'Mind & life', value: 'mind' },
    { label: 'History & letters', value: 'hist' },
    { label: 'Other', value: 'other' },
  ],
  defaultValue: '',
});

export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: 'Zack Zou' },
    navigation: {
      About: ['profile', 'about', 'aboutZh', 'socials', 'chat'],
      Sections: ['projects', 'writings', 'travel', 'journey', 'recs'],
    },
  },
  singletons: {
    profile: singleton({
      label: 'Profile',
      path: 'src/content/profile',
      format: { data: 'yaml' },
      schema: {
        name: bilingual('Name'),
        tagline: bilingual('Tagline', true),
        bio: bilingual('Short bio', true),
        aiNotes: fields.text({
          label: 'Notes for the AI',
          description: 'Extra facts the chat may use when answering as you (background, interests, how you like to answer). This is public in the repo.',
          multiline: true,
        }),
      },
    }),
    about: singleton({
      label: 'About page',
      path: 'src/content/about',
      format: { contentField: 'content' },
      entryLayout: 'content',
      schema: {
        headline: bilingual('Headline', true),
        content: fields.markdoc({
          label: 'Body',
          extension: 'md',
          options: { image: { directory: 'public/img/about', publicPath: '/img/about/' } },
        }),
      },
    }),
    aboutZh: singleton({
      label: 'About page · 中文',
      path: 'src/content/about-zh',
      format: { contentField: 'content' },
      entryLayout: 'content',
      schema: {
        content: fields.markdoc({
          label: '正文',
          extension: 'md',
          options: { image: { directory: 'public/img/about', publicPath: '/img/about/' } },
        }),
      },
    }),
    socials: singleton({
      label: 'Socials',
      path: 'src/content/socials',
      format: { data: 'yaml' },
      schema: {
        links: fields.array(
          fields.object({
            platform: fields.text({ label: 'Platform' }),
            handle: fields.text({ label: 'Handle' }),
            url: fields.url({ label: 'URL', description: 'Leave empty for an ID with no web link (e.g. WeChat) — the page then offers a copy button.' }),
          }),
          { label: 'Links', itemLabel: (p) => p.fields.platform.value || 'link' },
        ),
      },
    }),
    chat: singleton({
      label: 'Chat',
      path: 'src/content/chat',
      format: { data: 'yaml' },
      schema: {
        greeting: bilingual('Greeting', true),
        suggestions: fields.array(fields.text({ label: 'Question' }), {
          label: 'Suggested questions · English',
          itemLabel: (p) => p.value,
        }),
        suggestionsZh: fields.array(fields.text({ label: '问题' }), {
          label: 'Suggested questions · 中文',
          itemLabel: (p) => p.value,
        }),
      },
    }),
  },
  collections: {
    projects: collection({
      label: 'Projects',
      path: 'src/content/projects/*',
      slugField: 'name',
      format: { data: 'yaml' },
      columns: ['name', 'kind', 'year'],
      schema: {
        name: fields.slug({ name: { label: 'Name' } }),
        kind: fields.select({
          label: 'Tab',
          options: [
            { label: 'Focus', value: 'focus' },
            { label: 'Exploration', value: 'side' },
            { label: 'Hackathon', value: 'hackathon' },
          ],
          defaultValue: 'side',
        }),
        description: fields.text({ label: 'Description', multiline: true }),
        descriptionZh: fields.text({ label: 'Description · 中文', multiline: true }),
        award: fields.text({ label: 'Award', description: 'Shown as a badge, e.g. 2nd place.' }),
        awardZh: fields.text({ label: 'Award · 中文' }),
        url: fields.url({ label: 'Link', description: 'The project name links here; a GitHub link gets a GitHub mark.' }),
        links: fields.array(
          fields.object({
            label: fields.text({ label: 'Label' }),
            url: fields.url({ label: 'URL' }),
            image: fields.image({ label: 'Preview image', directory: 'public/img/projects', publicPath: '/img/projects/' }),
            group: fields.text({ label: 'Group', description: 'Links with the same group share one labelled row, e.g. Pull requests.' }),
            groupZh: fields.text({ label: 'Group · 中文' }),
            count: fields.integer({ label: 'Count', description: 'Small number after the label, e.g. how many pull requests.' }),
          }),
          { label: 'More links', description: 'Extra links shown under the description, e.g. Demo.', itemLabel: (p) => p.fields.label.value },
        ),
        note: fields.text({ label: 'Note', description: 'Small print under the links, e.g. "Demo needs a Qoder sign-in".' }),
        noteZh: fields.text({ label: 'Note · 中文' }),
        tags: fields.array(fields.text({ label: 'Tag' }), { label: 'Tags', itemLabel: (p) => p.value }),
        year: fields.integer({ label: 'Year' }),
        date: fields.date({ label: 'Date', description: 'Exact day (e.g. a hackathon); shown instead of the year.' }),
        order: fields.integer({ label: 'Order', description: 'Lower comes first.', defaultValue: 100 }),
        topic,
      },
    }),
    writings: collection({
      label: 'Writings',
      path: 'src/content/writings/*',
      slugField: 'title',
      format: { contentField: 'content' },
      entryLayout: 'content',
      columns: ['title', 'date'],
      schema: {
        title: fields.slug({ name: { label: 'Title' }, slug: { label: 'Slug', description: 'Used in the URL: /writings/<slug>/' } }),
        date: fields.date({ label: 'Date', defaultValue: { kind: 'today' }, validation: { isRequired: true } }),
        summary: fields.text({ label: 'Summary', multiline: true }),
        url: fields.url({ label: 'External link', description: 'If this piece lives elsewhere (Substack, Medium…), link it here and leave the body empty.' }),
        source: fields.text({ label: 'Source', description: 'e.g. substack, medium' }),
        draft: fields.checkbox({ label: 'Draft', defaultValue: false }),
        topic,
        content: fields.markdoc({
          label: 'Body',
          extension: 'md',
          options: { image: { directory: 'public/img/writings', publicPath: '/img/writings/' } },
        }),
      },
    }),
    journey: collection({
      label: 'Journey',
      path: 'src/content/journey/*',
      slugField: 'title',
      format: { data: 'yaml' },
      columns: ['title', 'role', 'start'],
      schema: {
        title: fields.slug({ name: { label: 'Organisation' } }),
        role: fields.text({ label: 'Role' }),
        city: bilingual('City'),
        start: fields.integer({ label: 'Start year' }),
        end: fields.integer({ label: 'End year', description: 'Leave empty if this is current.' }),
        description: fields.text({ label: 'Description', multiline: true }),
        topic,
      },
    }),
    travel: collection({
      label: 'Journey · travel (private)',
      path: 'private/travel/*',
      slugField: 'place',
      format: { data: 'yaml' },
      columns: ['place', 'start'],
      schema: {
        place: fields.slug({ name: { label: 'Place', description: 'City or area, in English, e.g. Kyoto' } }),
        placeZh: fields.text({ label: 'Place · 中文', description: '例如 京都' }),
        country: bilingual('Country'),
        start: fields.date({ label: 'From', validation: { isRequired: true } }),
        end: fields.date({ label: 'To', description: 'Leave empty for a single day or unknown.' }),
        note: bilingual('One-line note', true),
        lat: fields.number({ label: 'Latitude', description: 'For the map dot. In Google Maps, right-click the place and click the coordinates to copy them, e.g. 35.0116', step: 0.0001 }),
        lon: fields.number({ label: 'Longitude', description: 'e.g. 135.7681', step: 0.0001 }),
        home: fields.checkbox({ label: 'Hometown', description: 'Shown as 老家 / Hometown instead of a year, at the end of the list.', defaultValue: false }),
        photos: fields.array(
          fields.object({
            src: fields.image({ label: 'Photo', directory: 'private/travel/img', publicPath: 'img/' }),
            alt: fields.text({ label: 'Description' }),
          }),
          { label: 'Photos', itemLabel: (p) => p.fields.alt.value || 'Photo' },
        ),
      },
    }),
    recs: collection({
      label: 'Recs · videos',
      path: 'src/content/recs/*',
      slugField: 'title',
      format: { data: 'yaml' },
      columns: ['title', 'category', 'date'],
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        category: fields.select({
          label: 'Platform',
          description: 'Books come from Douban automatically.',
          options: [
            { label: 'YouTube', value: 'youtube' },
            { label: 'Bilibili', value: 'bilibili' },
          ],
          defaultValue: 'youtube',
        }),
        url: fields.url({ label: 'Video link', description: 'youtube.com/watch?v=… or bilibili.com/video/BV…' }),
        by: fields.text({ label: 'Channel / UP主' }),
        note: fields.text({ label: 'Why I recommend it', multiline: true }),
        date: fields.date({ label: 'Added on', description: 'Newest first.' }),
        topic,
      },
    }),
  },
});
