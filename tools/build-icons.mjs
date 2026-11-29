// Rebuilds every icon and the share card from assets/brand/emblem.svg: `npm run build-icons`.
// The PNGs and favicon.svg are committed at the site root; don't edit them by hand.
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('assets/brand/emblem.svg', root), 'utf8').replace(/\s*<!--[\s\S]*?-->/g, '');
const inner = source.slice(source.indexOf('>') + 1, source.lastIndexOf('</svg>'));

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>\n`;
/** The emblem with its mark scaled about the center (the backdrop stays full bleed). */
const scaled = (body, k, dy = 0) => body.replace('<g id="mark">', `<g id="mark" transform="translate(256 ${256 + dy}) scale(${k}) translate(-256 -256)">`);

const icon = svg(512, 512, inner);
// Maskable: launchers may crop to a circle of 80% of the width, so the whole mark sits inside it.
const maskable = svg(512, 512, scaled(inner, 0.86));
// Favicons: no floor, and a bigger M (re-centered) so it still reads at 16px.
const small = svg(512, 512, scaled(inner.replace(/\s*<g id="floor"[\s\S]*?<\/g>/, ''), 1.42, 32));

// The title, drawn as neon tube strokes: [width, path] on a 100-unit-tall grid.
const GLYPHS = {
  M: [70, 'M0 100V0L35 55L70 0V100'],
  A: [64, 'M0 100L32 0L64 100M12 66H52'],
  L: [48, 'M0 0V100H48'],
  O: [62, 'M0 31A31 31 0 0 1 62 31V69A31 31 0 0 1 0 69Z'],
  F: [50, 'M0 100V0H50M0 48H40'],
  T: [60, 'M0 0H60M30 0V100'],
  H: [58, 'M0 0V100M58 0V100M0 50H58'],
  E: [50, 'M50 0H0V100H50M0 49H40'],
  D: [60, 'M0 0H22C48 0 60 20 60 50S48 100 22 100H0Z'],
};
const GAP = 28, SPACE = 28;

/** One centered line of the sign, fitted to `height` px. Returns the SVG and its width. */
function sign(words, cx, top, height, weight, color, core) {
  const k = height / 100;
  let x = 0, paths = '';
  for (const ch of words) {
    if (ch === ' ') { x += SPACE; continue; }
    const [w, d] = GLYPHS[ch];
    paths += `<path transform="translate(${x} 0)" d="${d}"/>`;
    x += w + GAP;
  }
  const width = (x - GAP) * k;
  const layer = (stroke, sw, extra = '', dy = 0) => `<g transform="translate(${cx - width / 2} ${top + dy}) scale(${k})" fill="none" stroke="${stroke}" stroke-width="${sw / k}" stroke-linecap="round" stroke-linejoin="round"${extra}>${paths}</g>`;
  // (the blur is on an outer group, in card pixels: a straight line alone has an empty filter box)
  const body = `<g filter="url(#titleGlow)">${layer(color, weight * 1.5)}</g>${layer('#3a0648', weight, '', 7)}${layer(color, weight)}${layer(core, weight * 0.3)}`;
  return { body, width };
}

const TITLE_X = 817;
const card = svg(1200, 630, `
  <defs>
    <radialGradient id="cardBg" gradientUnits="userSpaceOnUse" cx="270" cy="300" r="900">
      <stop offset="0" stop-color="#2c0848"/><stop offset="0.6" stop-color="#12022a"/><stop offset="1" stop-color="#0a0014"/>
    </radialGradient>
    <filter id="titleGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="1200" height="630"><feGaussianBlur stdDeviation="12"/></filter>
    <clipPath id="tile"><rect x="70" y="105" width="420" height="420" rx="56"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="url(#cardBg)"/>
  <g clip-path="url(#tile)"><svg x="70" y="105" width="420" height="420" viewBox="0 0 512 512">${inner}</svg></g>
  <rect x="70" y="105" width="420" height="420" rx="56" fill="none" stroke="#ff4fb8" stroke-width="4"/>
  ${sign('MALL', TITLE_X, 150, 150, 22, '#ff2fd0', '#ffe6f8').body}
  ${sign('OF THE DEAD', TITLE_X, 376, 74, 11, '#2ee6ff', '#e8fdff').body}
  <path d="M557 498H1077" stroke="#ff4fb8" stroke-width="6" stroke-linecap="round"/>
`);

function png(markup, width, file) {
  const out = new Resvg(markup, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng();
  writeFileSync(new URL(file, root), out);
  console.log(`${file}  ${out.readUInt32BE(16)}x${out.readUInt32BE(20)}  ${out.length} bytes`);
}

png(icon, 192, 'icon-192.png');
png(icon, 512, 'icon-512.png');
png(maskable, 192, 'icon-maskable-192.png');
png(maskable, 512, 'icon-maskable-512.png');
png(icon, 180, 'apple-touch-icon.png');
png(small, 32, 'favicon-32.png');
writeFileSync(new URL('favicon.svg', root), small);
png(card, 1200, 'og-image.png');
