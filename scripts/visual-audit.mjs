// Manual visual audit: headless screenshots of every plugin page.
// Usage: node scripts/shots.mjs [baseUrl]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const OUT = 'shots';
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { path: '/', name: 'welcome' },
  { path: '/diagrams', name: 'diagrams' },
  { path: '/markdown', name: 'markdown' },
  { path: '/inspector', name: 'inspector' },
  { path: '/nope', name: 'notfound' },
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const browser = await chromium.launch();
for (const vp of VIEWPORTS) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    if (theme === 'dark') {
      // Prime persisted dark mode before app scripts run.
      await page.addInitScript(() => {
        try { localStorage.setItem('plugin-web:theme', 'dark'); } catch {}
        try { localStorage.setItem('theme', 'dark'); } catch {}
      });
    }
    for (const r of ROUTES) {
      await page.goto(BASE + r.path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      await page.screenshot({
        path: `${OUT}/${vp.name}-${theme}-${r.name}.png`,
        fullPage: vp.name === 'desktop',
      });
      if (r.path !== '/' && theme === 'light' && vp.name === 'desktop') {
        await page.screenshot({ path: `${OUT}/fold-${r.name}.png` }); // above-the-fold only
      }
    }
    // Palette + empty interactions on desktop light only.
    if (vp.name === 'desktop' && theme === 'light') {
      await page.goto(BASE + '/', { waitUntil: 'networkidle' });
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/palette.png` });
    }
    await ctx.close();
  }
}
await browser.close();
console.log(`Saved screenshots to ${OUT}/`);
