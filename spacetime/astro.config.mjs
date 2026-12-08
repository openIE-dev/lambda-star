// @ts-check
import { defineConfig } from 'astro/config';

// Static site for spacetime.lambdastar.org. Builds into ./docs (committed, like the main site's ../docs),
// which is what the deploy entry ships.
export default defineConfig({
  site: 'https://spacetime.lambdastar.org',
  output: 'static',
  outDir: './docs',
  compressHTML: true,
  trailingSlash: 'ignore',
  build: {
    assets: '_assets',
    format: 'file',
    inlineStylesheets: 'never',
  },
  vite: {
    build: { cssMinify: true, assetsInlineLimit: 0 },
  },
});
