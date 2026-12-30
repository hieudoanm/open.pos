import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:3300');
await page.waitForTimeout(1800);

const shots = [
  ['01-overview-light', null],
  ['03-register', /^Register/],
  ['05-menu', /^Menu/],
  ['06-tables', /^Tables/],
  ['07-kitchen-display', /^Kitchen/],
  ['08-inventory', /^Inventory/],
  ['09-customers', /^Customers/],
  ['10-reservations', /^Reservations/],
  ['11-reports', /^Reports/],
  ['12-settings', /^Settings/],
  ['13-online-orders', /^Online orders/],
  ['14-purchasing', /^Purchasing/],
];
for (const [name, nav] of shots) {
  if (nav) {
    await page.getByRole('button', { name: nav }).first().click();
    await page.waitForTimeout(900);
  }
  await page.screenshot({ path: `screenshots/desktop/${name}.png` });
}
await page.evaluate(() => {
  document.documentElement.setAttribute('data-theme', 'dark');
});
await page.getByRole('button', { name: /^Overview/ }).first().click().catch(() => {});
await page.waitForTimeout(600);
await page.screenshot({ path: 'screenshots/desktop/02-overview-dark.png' });
await browser.close();
console.log('shots done');
