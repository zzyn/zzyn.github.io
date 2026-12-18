// Site-wide settings (formerly _config.yml).
export const site = {
  title: '法天贵真',
  tagline: '人能常清静，天地悉皆归。',
  url: 'https://zzyn.github.io',
  // big name on the home page, per language (put your Chinese name in `zh` if you like)
  name: { en: 'Zack Zou', zh: '法天贵真' },
  verse: ['人能常清静', '天地悉皆归'],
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
    { en: 'writings', zh: '文章', url: '/blog/' },
    { en: 'categories', zh: '分类', url: '/blog/categories/' },
    { en: 'tags', zh: '标签', url: '/blog/tags/' },
    { en: 'about', zh: '关于', url: '/about/' },
    { en: 'github', zh: '代码', url: 'https://github.com/zzyn' },
  ],
  mathjax: true,
  googleAnalytics: '', // e.g. 'G-XXXXXXX'; leave blank to disable
  disqus: 'zzyn', // leave blank to disable comments
};
