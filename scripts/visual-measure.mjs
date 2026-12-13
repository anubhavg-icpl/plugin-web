// Deep measurement of docs/backstage-comparison.html:
//  - projected SVG text size inside each embedded Archify diagram (legibility floor 6px, target 7.5px+)
//  - text element overlap collisions inside each diagram
//  - top-page text font sizes and sub-12px offenders
//  - element overflow beyond its clipping container
import { chromium } from 'playwright';

const browser = await chromium.launch();
const report = {};

for (const vp of [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto('file:///home/anubhavg/Desktop/plugin-web/docs/backstage-comparison.html');
  await page.waitForTimeout(2500);

  // 1. Top-page text sizes.
  const pageText = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const sizes = [];
    let n;
    while ((n = walker.nextNode())) {
      const el = n.parentElement;
      if (!el || !n.textContent.trim() || el.closest('iframe')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const s = getComputedStyle(el);
      sizes.push(parseFloat(s.fontSize));
    }
    sizes.sort((a, b) => a - b);
    return {
      count: sizes.length,
      min: sizes[0],
      p05: sizes[Math.floor(sizes.length * 0.05)],
      median: sizes[Math.floor(sizes.length / 2)],
      below11: sizes.filter((x) => x < 11).length,
    };
  });
  report[vp.name] = { pageText };

  // 2. Each embedded diagram: scroll it into view (lazy iframes load on approach),
  //    wait for load, then measure projected text size + label overlaps.
  const frames = page.frames().filter((f) => f !== page.mainFrame());
  for (const f of frames) {
    const title = await f.title();
    const idx = title.includes('plugin-web') ? 0 : 1;
    await page.evaluate((i) => {
      document.querySelectorAll('.diagram-frame')[i]?.scrollIntoView({ block: 'start' });
    }, idx);
    await f.waitForLoadState('load').catch(() => {});
    await page.waitForTimeout(1200);
    const m = await f.evaluate(() => {
      const texts = [...document.querySelectorAll('svg text')];
      const sizes = [];
      const boxes = [];
      for (const t of texts) {
        const r = t.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const ctm = t.getScreenCTM();
        const scale = ctm ? ctm.a : 1;
        const fs = parseFloat(getComputedStyle(t).fontSize) || 12;
        sizes.push(fs * scale);
        boxes.push({ el: t, r, label: (t.textContent || '').trim().slice(0, 24) });
      }
      sizes.sort((a, b) => a - b);
      // Overlap collisions between rendered text boxes.
      const collisions = [];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].r, b = boxes[j].r;
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 2 && oy > 2) {
            collisions.push(`${boxes[i].label} ↔ ${boxes[j].label} (${Math.round(ox)}x${Math.round(oy)}px)`);
          }
        }
      }
      const svg = document.querySelector('svg');
      return {
        textCount: sizes.length,
        minPx: sizes[0] ? +sizes[0].toFixed(2) : null,
        p10: sizes.length ? +sizes[Math.floor(sizes.length * 0.1)].toFixed(2) : null,
        median: sizes.length ? +sizes[Math.floor(sizes.length / 2)].toFixed(2) : null,
        collisions: collisions.length,
        collisionSamples: collisions.slice(0, 5),
        svgW: svg ? Math.round(svg.getBoundingClientRect().width) : null,
        svgH: svg ? Math.round(svg.getBoundingClientRect().height) : null,
      };
    });
    report[vp.name][title.includes('plugin-web') ? 'pluginWebDiagram' : 'backstageDiagram'] = m;
  }
  await page.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 1));
