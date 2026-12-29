/**
 * E2E screenshot capture — renders the static export (out/) in headless
 * Chromium and saves responsive light/dark PNGs into ../screenshots/.
 *
 * The production build lives under the `/open.pos` basePath, so this script
 * serves `out/` with that prefix stripped — same URLs GitHub Pages uses.
 *
 * Usage: pnpm e2e:screenshots   (run `pnpm build` first if out/ is stale)
 */

import { createServer } from 'node:http';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = join(ROOT, 'out');
const SHOTS_DIR = join(ROOT, 'screenshots');
const BASE_PATH = '/open.pos';
const LIGHT_THEME = 'open-pos-light';
const DARK_THEME = 'open-pos-dark';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

async function resolveFile(urlPath) {
  let path = decodeURIComponent(urlPath);
  if (path.startsWith(BASE_PATH)) path = path.slice(BASE_PATH.length) || '/';
  let file = normalize(join(OUT_DIR, path));
  if (!file.startsWith(OUT_DIR)) return null;
  const fileStat = await stat(file).catch(() => null);
  if (fileStat?.isDirectory()) {
    const index = join(file, 'index.html');
    file = (await stat(index).catch(() => null))?.isFile()
      ? index
      : `${file}.html`;
  } else if (!extname(file)) {
    file += '.html';
  }
  return (await stat(file).catch(() => null))?.isFile() ? file : null;
}

function serve() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const file = await resolveFile(new URL(req.url, 'http://x').pathname);
      if (!file) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      });
      res.end(await readFile(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const server = await serve();
const port = server.address().port;
const base = `http://127.0.0.1:${port}${BASE_PATH}`;

async function capture(page, directory, name) {
  await mkdir(join(SHOTS_DIR, directory), { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(SHOTS_DIR, directory, name) });
  console.log(`saved screenshots/${directory}/${name}`);
}

async function captureSections(page, directory, theme, themeName) {
  await page.evaluate(
    (value) => document.documentElement.setAttribute('data-theme', value),
    theme
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture(page, directory, `00-home-${themeName}.png`);
  for (const [index, section] of [
    'features',
    'security',
    'how-it-works',
    'install',
  ].entries()) {
    await page.locator(`#${section}`).scrollIntoViewIfNeeded();
    await capture(
      page,
      directory,
      `${String(index + 1).padStart(2, '0')}-${section}-${themeName}.png`
    );
  }
}

try {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 2,
  });
  const response = await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  if (!response?.ok())
    throw new Error(`landing export → HTTP ${response?.status()}`);

  await captureSections(page, 'desktop', LIGHT_THEME, 'light');
  await page.evaluate(() => window.scrollTo(0, 0));
  await captureSections(page, 'desktop', DARK_THEME, 'dark');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await captureSections(page, 'mobile', LIGHT_THEME, 'light');
  await page.evaluate(() => window.scrollTo(0, 0));
  await captureSections(page, 'mobile', DARK_THEME, 'dark');

  await browser.close();
} finally {
  server.close();
}
