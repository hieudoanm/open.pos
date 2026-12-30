import { createServer } from 'node:http';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = join(ROOT, 'out');
const SHOTS_DIR = join(ROOT, 'screenshots', 'desktop');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

async function resolveFile(urlPath) {
  let file = normalize(join(OUT_DIR, decodeURIComponent(urlPath)));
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
const base = `http://127.0.0.1:${port}`;

try {
  await mkdir(SHOTS_DIR, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => window.localStorage.clear());
  const page = await context.newPage();
  const save = async (name) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOTS_DIR, name) });
    console.log(`saved screenshots/desktop/${name}`);
  };
  const openModule = async (label) => {
    await page.locator('aside button', { hasText: label }).click();
    await page.waitForTimeout(150);
  };

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New sale' }).first().waitFor();
  await save('01-overview-light.png');

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await save('02-overview-dark.png');
  await page.getByRole('button', { name: 'Toggle theme' }).click();

  const modules = [
    ['Register', '03-register.png'],
    ['Menu', '05-menu.png'],
    ['Tables', '06-tables.png'],
    ['Kitchen display', '07-kitchen-display.png'],
    ['Inventory', '08-inventory.png'],
    ['Purchasing', '14-purchasing.png'],
    ['Customers', '09-customers.png'],
    ['Reservations', '10-reservations.png'],
    ['Online orders', '13-online-orders.png'],
    ['Reports', '11-reports.png'],
    ['Settings', '12-settings.png'],
  ];
  for (const [label, file] of modules) {
    await openModule(label);
    await save(file);
    if (label === 'Register') {
      await page
        .getByRole('button', { name: /Vietnamese milk coffee/ })
        .click();
      await save('04-item-customizer.png');
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
  }

  await browser.close();
} finally {
  server.close();
}
