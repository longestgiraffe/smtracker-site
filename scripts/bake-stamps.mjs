// Prints the landing page's tracker stamps once, into images, so a visitor's browser does not have to work out
// their print filters (several noise filters per stamp) when the stamps first come on screen.
//
// It opens the page with the pictures drawn live (?stamps=live), lays each stamp's picture flat in a square of its
// own, and saves it as a transparent image: components/landing/assets/stamps/stamp-<i>.webp. It also prints the soft
// edge of a stamp's block of ink once, as a mask: app/ink-edge.png.
//
// Run it with the dev server up (./bin/run npm run dev), after changing a stamp's drawing, ink or print:
//   PLAYWRIGHT_BROWSERS_PATH=.toolchain/ms-playwright ./bin/run node scripts/bake-stamps.mjs [http://localhost:3003]
// It uses the project's own WebKit (.toolchain/pw, .toolchain/ms-playwright) and ffmpeg; nothing is installed.

import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, '.toolchain/pw/package.json'));
const { webkit } = require('playwright-core');
// the project's own ffmpeg (.toolchain/ffmpeg), to turn each print into a small WebP
const ffmpeg = resolve(root, '.toolchain/ffmpeg/node_modules/ffmpeg-static/ffmpeg');

const base = process.argv[2] || 'http://localhost:3003';
// a picture is about 130 css px wide on a wide screen: printed at 160 px, twice over for sharp screens
const SIDE = 160;
const SCALE = 2;

const browser = await webkit.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: SCALE });
await page.goto(`${base}/?stamps=live`, { waitUntil: 'networkidle' });
await page.locator('.stamp-picture svg').first().waitFor();
await page.evaluate(() => document.fonts.ready);

// only the picture being printed shows: everything else on the page is hidden, and the page has no background
await page.addStyleTag({
  content: 'html,body{background:transparent!important} body *:not(#bake):not(#bake *){visibility:hidden!important} #bake,#bake *{visibility:visible!important}',
});

const count = await page.locator('.stamp-picture svg').count();
for (let i = 0; i < count; i++) {
  // the picture, copied into a flat square of its own over the page (the stamp itself is tilted and floating), with
  // its stamp's ink and the classes its colors and glows come from
  await page.evaluate(
    ([i, side]) => {
      const svg = document.querySelectorAll('.stamp-picture svg')[i];
      const ink = getComputedStyle(svg.closest('.sm-stamp')).getPropertyValue('--stamp-ink');
      const box = document.createElement('div');
      box.id = 'bake';
      box.className = 'ill-ink ill-stamp stamp-picture';
      box.style.cssText = `--stamp-ink:${ink};position:fixed;left:0;top:0;width:${side}px;height:${side}px;z-index:2147483647;background:transparent`;
      box.innerHTML = svg.outerHTML;
      document.body.append(box);
    },
    [i, SIDE],
  );
  const png = resolve(root, `components/landing/assets/stamps/stamp-${i}.png`);
  const out = resolve(root, `components/landing/assets/stamps/stamp-${i}.webp`);
  await page.locator('#bake').screenshot({ path: png, omitBackground: true });
  await page.evaluate(() => document.getElementById('bake')?.remove());
  // a lossy WebP keeps its transparency and looks the same at a stamp's size, at a sixth of the PNG's weight
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', '82', '-alpha_quality', '90', out]);
  rmSync(png);
  console.log('printed', out);
}

// the edge of a stamp's block of ink, as a mask: a block a typical stamp's size (twice over), its outline wandering
// by about a pixel, as ink spreads into paper (stretched over each stamp's block, whatever its size)
const edge = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: SCALE });
await edge.setContent(`<html><body style="margin:0;background:transparent">
  <svg width="0" height="0" style="position:absolute"><filter id="e" x="-4%" y="-4%" width="108%" height="108%">
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="5" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.2" xChannelSelector="R" yChannelSelector="G"/>
  </filter></svg>
  <div style="padding:4px"><div id="block" style="width:120px;height:150px;background:#000;filter:url(#e)"></div></div>
</body></html>`);
const edgeOut = resolve(root, 'app/ink-edge.png');
await edge.locator('#block').screenshot({ path: edgeOut, omitBackground: true });
console.log('printed', edgeOut);

await browser.close();
