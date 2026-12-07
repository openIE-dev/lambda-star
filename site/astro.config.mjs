// @ts-check
import { defineConfig } from 'astro/config';

// Static Λ* site. Builds straight into ../docs, the folder the lambdastar
// deploy entry ships (dist_dir = "docs"), so the deploy itself is unchanged.
export default defineConfig({
  site: 'https://lambdastar.org',
  output: 'static',
  outDir: '../docs',
  compressHTML: true,
  trailingSlash: 'ignore',
  build: {
    assets: '_assets',
    // engineers.html, status.html: the same URLs the site has always had.
    format: 'file',
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      cssMinify: true,
      assetsInlineLimit: 0,
    },
  },
});
