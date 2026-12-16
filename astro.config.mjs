import mdx from '@astrojs/mdx';
import { defineConfig } from 'astro/config';
import remarkCjkFriendly from 'remark-cjk-friendly/parseOnly';

export default defineConfig({
  site: 'https://www.xuweinan.com',
  integrations: [mdx()],
  devToolbar: { enabled: false },
  // 「工具」页已升级为「产品」页;/tools/ 下的具体工具(flypy、travel-maps)路径不变
  redirects: { '/tools/': '/products/', '/work/shuya-work': '/work/soia-work-case/' },
  markdown: {
    remarkPlugins: [remarkCjkFriendly],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      defaultColor: false,
    },
  },
});
