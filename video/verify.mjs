import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, extname } from 'node:path';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const root = dirname(fileURLToPath(import.meta.url));
const site = join(root, 'site');
const output = join(root, 'output');
const remote = process.argv.find((value) => value.startsWith('--url='))?.slice(6);
const base = remote ?? 'http://127.0.0.1:5214';
const config = JSON.parse(await readFile(join(site, 'vercel.json'), 'utf8'));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.vtt': 'text/vtt' };
let server;
let browser;

if (!remote) {
  server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, base);
      const path = resolve(site, `.${url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)}`);
      if (!path.startsWith(`${site}/`)) throw new Error('Invalid path');
      const file = await stat(path);
      if (!file.isFile()) throw new Error('Not a file');
      for (const header of config.headers[0].headers) response.setHeader(header.key, header.value);
      response.setHeader('Content-Type', types[extname(path)] ?? 'application/octet-stream');
      response.setHeader('Accept-Ranges', 'bytes');
      const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
      const start = match ? Number(match[1]) : 0;
      const end = match?.[2] ? Math.min(Number(match[2]), file.size - 1) : file.size - 1;
      if (match) {
        response.statusCode = 206;
        response.setHeader('Content-Range', `bytes ${start}-${end}/${file.size}`);
      }
      response.setHeader('Content-Length', end - start + 1);
      if (request.method === 'HEAD') response.end();
      else createReadStream(path, { start, end }).pipe(response);
    } catch {
      response.statusCode = 404;
      response.end('Not found');
    }
  });
  await new Promise((done) => server.listen(5214, '127.0.0.1', done));
}

try {
  await mkdir(output, { recursive: true });
  const result = { checkedAt: new Date().toISOString(), environment: remote ? 'public Vercel' : 'local static site', base, checks: [] };
  const pageResponse = await fetch(base);
  assert.equal(pageResponse.status, 200, 'Page must be public without authentication');
  assert.match(pageResponse.headers.get('content-security-policy') ?? '', /default-src 'self'/);
  const range = await fetch(`${base}/CampusCloud-Motion-Demo-1080p.mp4`, { headers: { range: 'bytes=0-4095' } });
  assert.equal(range.status, 206, 'MP4 range requests must work');
  assert.match(range.headers.get('content-type') ?? '', /video\/mp4/);
  assert.match(range.headers.get('content-range') ?? '', /^bytes 0-4095\//);
  assert.equal((await range.arrayBuffer()).byteLength, 4096);
  result.checks.push('public HTTP 200, CSP, MP4 MIME and HTTP 206 byte-range playback');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base);
  await page.getByRole('heading', { name: /Ruang untuk/ }).waitFor();
  await page.waitForFunction(() => document.querySelector('#demo').readyState >= 1);
  const media = await page.locator('#demo').evaluate((video) => ({ duration: video.duration, width: video.videoWidth, height: video.videoHeight, paused: video.paused, autoplay: video.autoplay, tracks: video.textTracks.length }));
  assert.equal(Math.round(media.duration), 64);
  assert.equal(media.width, 1920);
  assert.equal(media.height, 1080);
  assert.equal(media.autoplay, false);
  assert.equal(media.paused, true);
  assert.equal(media.tracks, 1);
  await page.locator('#demo').evaluate((video) => { video.textTracks[0].mode = 'hidden'; });
  await page.waitForFunction(() => document.querySelector('#demo').textTracks[0].cues?.length === 12);
  await page.locator('#demo').evaluate(async (video) => { video.muted = true; await video.play(); });
  await page.waitForFunction(() => document.querySelector('#demo').currentTime > .15);
  await page.locator('#demo').evaluate((video) => video.pause());
  await page.locator('[data-seek="33"]').click();
  await page.waitForFunction(() => { const v = document.querySelector('#demo'); return v.currentTime >= 33 && v.currentTime < 35 && !v.paused; });
  await page.locator('#demo').evaluate((video) => video.pause());
  result.checks.push('1920x1080, 64s, no autoplay, native playback advances, chapter seek works, caption track exists');
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  assert.deepEqual(a11y.violations.map(({ id, impact }) => ({ id, impact })), [], 'Selected automated WCAG checks');
  result.checks.push('desktop selected axe WCAG checks: zero violations');
  await page.screenshot({ path: join(output, `${remote ? 'live' : 'local'}-desktop.jpg`), fullPage: true });
  await page.goto(base);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent.trim()), 'Lewati ke video');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'film');
  result.checks.push('keyboard skip link focuses video section');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole('heading', { name: /Video online/ }).waitFor();
  const mobileA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  assert.deepEqual(mobileA11y.violations.map(({ id, impact }) => ({ id, impact })), []);
  await page.screenshot({ path: join(output, `${remote ? 'live' : 'local'}-mobile.jpg`), fullPage: true });
  result.checks.push('390px mobile: no horizontal overflow, disclosure visible, zero selected axe violations');
  assert.deepEqual(errors, []);
  result.media = media;
  result.status = 'PASS';
  await writeFile(join(output, remote ? 'live-verification.json' : 'site-verification.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((done) => server.close(done));
}
