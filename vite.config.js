// Production build for GitHub Pages (https://kungFuDOOM.github.io/zombies/).
// Local play does NOT use this: `npm start` serves the source files raw at / (server.js).
import { defineConfig } from 'vite';
import { cpSync, mkdirSync } from 'node:fs';

// Files that must ship untouched: import-map targets, models, voices, the service worker and
// manifest (sw.js must stay a plain file at the site root so its scope is the whole /zombies/).
const ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png',
  'apple-touch-icon.png', 'favicon-32.png', 'favicon.svg', 'og-image.png'];
const STATIC = ['vendor', 'assets', 'sw.js', 'manifest.webmanifest', ...ICONS, '.nojekyll'];

export default defineConfig({
  base: process.env.BASE_PATH || '/zombies/',
  publicDir: false,
  build: {
    assetsInlineLimit: 0, // never turn a small icon into a data: URL; the rewrite below needs its file name
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: { polyfill: false }, // no extra inline/preload script: keeps the CSP hash valid
    rollupOptions: {
      // 'three' and 'three/addons/*' are resolved in the browser by the import map in index.html
      external: [/^three($|\/)/],
    },
  },
  plugins: [{
    name: 'copy-static',
    enforce: 'post',
    apply: 'build',
    // Vite would hash the manifest/icons (breaking the manifest's relative start_url and icon
    // paths), so point the <link>s at the plain copies shipped below and drop the hashed ones.
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      let source = String(html.source);
      for (const file of ['manifest.webmanifest', ...ICONS]) {
        const [, name, ext] = /^(.*)\.(\w+)$/.exec(file);
        const hashed = `assets/${name}-[\\w-]{8}\\.${ext}`;
        for (const k of Object.keys(bundle)) if (new RegExp(`^${hashed}$`).test(k)) delete bundle[k];
        source = source.replace(new RegExp(`href="[^"]*/${hashed}"`, 'g'), `href="${file}"`);
      }
      html.source = source;
    },
    closeBundle() {
      mkdirSync('dist', { recursive: true });
      for (const f of STATIC) cpSync(f, `dist/${f}`, { recursive: true });
    },
  }],
});
