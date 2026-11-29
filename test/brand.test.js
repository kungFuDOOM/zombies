import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url));
const html = read('index.html').toString();
const SITE = 'https://kungfudoom.github.io/zombies/';
const SIZES = {
  'icon-192.png': [192, 192], 'icon-512.png': [512, 512], 'icon-maskable-192.png': [192, 192],
  'icon-maskable-512.png': [512, 512], 'apple-touch-icon.png': [180, 180], 'favicon-32.png': [32, 32],
  'og-image.png': [1200, 630],
};
const meta = (key) => html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`))?.[1];

test('the page has link-preview tags with absolute URLs', () => {
  assert.equal(meta('og:type'), 'website');
  assert.equal(meta('og:title'), 'Mall of the Dead');
  assert.equal(meta('og:url'), SITE);
  assert.equal(meta('og:image'), `${SITE}og-image.png`);
  assert.equal(meta('og:image:type'), 'image/png');
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:title'), 'Mall of the Dead');
  assert.equal(meta('twitter:image'), `${SITE}og-image.png`);
  for (const key of ['og:description', 'og:image:alt', 'twitter:description']) assert.ok(meta(key), key);
});

test('the page names the home-screen shortcut and links its icons', () => {
  assert.equal(meta('apple-mobile-web-app-title'), 'MotD');
  assert.ok(html.includes('<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">'));
  assert.ok(html.includes('href="favicon.svg" type="image/svg+xml"'));
  assert.ok(html.includes('href="favicon-32.png" sizes="32x32"'));
});

test('every icon and the share card exist at the expected size', () => {
  for (const [file, size] of Object.entries(SIZES)) {
    const png = read(file);
    assert.equal(png.subarray(1, 4).toString(), 'PNG', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size, file);
  }
  assert.match(read('favicon.svg').toString(), /^<svg /);
});

test('the manifest lists the plain and maskable icons', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Mall of the Dead');
  assert.equal(m.short_name, 'MotD');
  for (const purpose of [undefined, 'maskable']) {
    const icons = m.icons.filter((i) => i.purpose === purpose);
    assert.deepEqual(icons.map((i) => i.sizes), ['192x192', '512x512']);
    for (const i of icons) assert.equal(SIZES[i.src].join('x'), i.sizes, i.src);
  }
});

test('npm start serves the icons and the share card', async () => {
  const { server } = await import('../server.js');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    for (const file of [...Object.keys(SIZES), 'favicon.svg']) {
      const res = await new Promise((resolve, reject) => {
        request({ host: '127.0.0.1', port, path: `/${file}` }, (r) => { r.resume(); r.on('end', () => resolve(r)); }).on('error', reject).end();
      });
      assert.equal(res.statusCode, 200, file);
      assert.equal(res.headers['content-type'], file.endsWith('.svg') ? 'image/svg+xml' : 'image/png', file);
    }
  } finally {
    server.close();
  }
});
