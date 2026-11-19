// Run from a workspace with Playwright installed: node render-slides.mjs /absolute/path/to/playwright/index.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
const modulePath = process.argv[2];
if (!modulePath) throw new Error('Provide the absolute path to an installed Playwright index.mjs');
const { chromium } = await import(pathToFileURL(modulePath).href);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(new URL('./slides.html', import.meta.url).href);
  await page.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  if (await page.locator('.slide').count() !== 10) throw new Error('Expected ten slides');
  for (let i = 0; i < 10; i++) {
    await page.evaluate(i => window.show(i), i);
    const overflow = await page.locator('.slide.active').evaluate(el => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth);
    if (overflow) throw new Error(`Slide ${i + 1} overflows`);
  }
  await page.evaluate(() => window.show(0));
  await page.screenshot({ path: fileURLToPath(new URL('./preview.png', import.meta.url)) });
  await page.pdf({ path: fileURLToPath(new URL('./slides.pdf', import.meta.url)), printBackground: true, preferCSSPageSize: true });
  console.info('Verified 10 slides; wrote slides.pdf and preview.png');
} finally { await browser.close(); }
