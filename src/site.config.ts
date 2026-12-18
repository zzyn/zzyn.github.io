// Site-wide settings (formerly _config.yml).
export const site = {
  title: '法天贵真',
  tagline: '人能常清静，天地悉皆归。',
  url: 'https://zzyn.github.io',
  greeting: "hello, i'm",
  postsPerPage: 5,
  author: {
    name: 'Zack Zou',
    email: 'zzyn125@gmail.com',
  },
  contact: [
    { label: 'linkedin', url: 'https://www.linkedin.com/in/zongyin/' },
    { label: 'github', url: 'https://github.com/zzyn' },
    { label: 'email', url: 'mailto:zzyn125@gmail.com' },
  ],
  // numbered menu on the home page + tabs in the top bar
  nav: [
    { title: 'blog', url: '/blog/' },
    { title: 'categories', url: '/blog/categories/' },
    { title: 'tags', url: '/blog/tags/' },
    { title: 'about', url: '/about/' },
    { title: 'github', url: 'https://github.com/zzyn' },
  ],
  mathjax: true,
  googleAnalytics: '', // e.g. 'G-XXXXXXX'; leave blank to disable
  disqus: 'zzyn', // leave blank to disable comments
};
