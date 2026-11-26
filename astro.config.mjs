// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { katexPlugin } from './src/lib/katex-plugin.mjs';

// https://astro.build/config
export default defineConfig({
  // Required: absolute URLs for the sitemap and for canonical/OG tags in BaseHead.
  site: 'https://nickwitham.com',
  // Output stays static (the default). No adapter â€” Cloudflare Pages serves dist/ as-is.
  integrations: [sitemap()],
  markdown: {
    // Default Sätteri processor, plus $inline$ and $$display$$ math rendered
    // to HTML at build time by KaTeX (see src/lib/katex-plugin.mjs).
    processor: satteri({
      features: { math: true },
      mdastPlugins: [katexPlugin],
    }),
    // Built-in Shiki. Two themes so code blocks follow prefers-color-scheme;
    // the CSS that switches them lives in Prose.astro.
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
  },
});
