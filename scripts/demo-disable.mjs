// Demo: disable one plugin, then all plugins, exactly the way the
// Platform Inspector UI does it (storage key + reload), verified headless.
import { chromium } from 'playwright';

const KEY = 'plugin-web:app-settings:disabledPlugins';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const navItems = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('nav[aria-label="Plugin navigation"] a')].map((a) => a.textContent.trim()),
  );
const visit = (path) => page.goto('http://localhost:4173' + path, { waitUntil: 'networkidle' }).then(() => page.waitForTimeout(300));
const setDisabled = (ids) =>
  page.evaluate((ids) => localStorage.setItem('plugin-web:app-settings:disabledPlugins', JSON.stringify(ids)), ids);

console.log('1) BASELINE — no disabled plugins');
await visit('/');
console.log('   sidebar:', await navItems(), '\n');

console.log('2) DISABLE ONE — diagram-canvas (what the Inspector toggle writes)');
await setDisabled(['diagram-canvas']);
await visit('/');
console.log('   sidebar:', await navItems());
await visit('/diagrams');
console.log('   /diagrams now shows:', await page.getByRole('heading', { level: 1 }).textContent(), '\n');

console.log('3) DISABLE ALL — every plugin id in the list');
await setDisabled(['welcome', 'diagram-canvas', 'markdown-visualizer', 'platform-inspector']);
await visit('/');
console.log('   sidebar:', await navItems());
for (const p of ['/', '/markdown', '/inspector']) {
  await visit(p);
  const h1 = await page.getByRole('heading', { level: 1 }).textContent().catch(() => '(none)');
  console.log(`   ${p} ->`, h1);
}

console.log('\n4) CLEANUP — re-enable everything');
await page.evaluate(() => localStorage.removeItem('plugin-web:app-settings:disabledPlugins'));
await visit('/');
console.log('   sidebar:', await navItems());

await browser.close();
