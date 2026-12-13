// Alignment + contrast + overflow audit for docs/backstage-comparison.html
import { chromium } from 'playwright';

const AUDIT = () => {
  const lum = (r, g, b) => {
    const f = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => {
    const l1 = lum(a[0], a[1], a[2]), l2 = lum(b[0], b[1], b[2]);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const parse = (c) => {
    const m = c && c.match(/rgba?\(([\d.]+),?\s+([\d.]+),?\s+([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], alpha: m[4] === undefined ? 1 : +m[4] };
  };
  const out = { overflow: [], contrast: [], gridAlign: [], headings: [] };

  // 1. Horizontal overflow
  const docW = document.documentElement.scrollWidth;
  if (docW > window.innerWidth + 1) out.overflow.push(`scrollWidth ${docW} > viewport ${window.innerWidth}`);

  // 2. Contrast on visible text
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  let n;
  while ((n = walker.nextNode())) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !el.textContent.trim()) continue;
    seen.add(el);
    if (el.closest('style,script')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    const fg = parse(s.color);
    if (!fg) continue;
    let stack = [], cur = el, opaque = false;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const img = cs.backgroundImage;
      if (img && img !== 'none' && !img.includes('url(')) {
        const stops = [...img.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter(Boolean);
        if (stops.length) { stack.push(stops[stops.length - 1]); opaque = true; break; }
      }
      const bg = parse(cs.backgroundColor);
      if (bg && bg.alpha > 0) {
        stack.push(bg);
        if (bg.alpha >= 0.99) { opaque = true; break; }
      }
      cur = cur.parentElement;
    }
    if (!opaque) stack.push({ r: 244, g: 244, b: 245, alpha: 1 });
    const bgTop = stack[0];
    const bgRGB = bgTop.alpha >= 0.99 ? [bgTop.r, bgTop.g, bgTop.b] : [244, 245, 245];
    const ratio = contrast([fg.r, fg.g, fg.b], bgRGB);
    const px = parseFloat(s.fontSize);
    const bold = parseInt(s.fontWeight) >= 700;
    const large = px >= 24 || (px >= 18.66 && bold);
    if (ratio < (large ? 3 : 4.5)) {
      out.contrast.push(`${ratio.toFixed(2)}:1 "${el.textContent.trim().slice(0, 30)}" ${s.fontSize} ${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`);
    }
  }

  // 3. Layer-stack alignment: per grid row, both platform boxes share top & height.
  document.querySelectorAll('.lgrid').forEach((grid) => {
    const rows = new Map();
    [...grid.children].forEach((c) => {
      const r = c.getBoundingClientRect();
      if (r.width === 0 || c.classList.contains('l-head')) return;
      const key = Math.round(r.top);
      const k = [...rows.keys()].find((kk) => Math.abs(kk - key) < 8) ?? key;
      if (!rows.has(k)) rows.set(k, []);
      rows.get(k).push(c);
    });
    rows.forEach((row) => {
      const boxes = row.filter((c) => c.classList.contains('l-box'));
      if (boxes.length < 2) return;
      const tops = boxes.map((c) => c.getBoundingClientRect().top);
      const bots = boxes.map((c) => c.getBoundingClientRect().bottom);
      if (Math.max(...bots) - Math.min(...bots) > 4) {
        out.gridAlign.push(`layer row height spread ${Math.round(Math.max(...bots) - Math.min(...bots))}px`);
      }
      if (Math.max(...tops) - Math.min(...tops) > 4) {
        out.gridAlign.push(`layer row top spread ${Math.round(Math.max(...tops) - Math.min(...tops))}px`);
      }
    });
  });

  // Stats grid rows aligned.
  document.querySelectorAll('.stats').forEach((grid) => {
    const cards = [...grid.children].filter((c) => getComputedStyle(c).display !== 'none');
    const rows = new Map();
    cards.forEach((c) => {
      const r = c.getBoundingClientRect();
      const key = Math.round(r.top);
      const k = [...rows.keys()].find((kk) => Math.abs(kk - key) < 8) ?? key;
      if (!rows.has(k)) rows.set(k, []);
      rows.get(k).push(c);
    });
    rows.forEach((row) => {
      if (row.length < 2) return;
      const bots = row.map((c) => c.getBoundingClientRect().bottom);
      if (Math.max(...bots) - Math.min(...bots) > 4) out.gridAlign.push(`stat row height spread ${Math.round(Math.max(...bots) - Math.min(...bots))}px`);
    });
  });

  // Matrix table: same-row cells share top (desktop table layout only — the
  // mobile layout stacks cells into blocks, so tops differ by design).
  const thead = document.querySelector('.matrix thead');
  if (thead && getComputedStyle(thead).display !== 'none') {
    document.querySelectorAll('.matrix tbody tr').forEach((tr) => {
      const tops = [...tr.children].map((td) => td.getBoundingClientRect().top);
      if (Math.max(...tops) - Math.min(...tops) > 4) out.gridAlign.push('matrix row cell top misaligned');
    });
  }

  // 4. Heading order
  const hs = [...document.querySelectorAll('h1,h2,h3')].map((h) => +h.tagName[1]);
  let prev = 0;
  hs.forEach((lvl) => {
    if (lvl - prev > 1) out.headings.push(`skipped h${prev} -> h${lvl}`);
    prev = lvl;
  });

  return out;
};

const browser = await chromium.launch();
const findings = {};
for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'laptop', width: 1280, height: 800 }, { name: 'mobile', width: 390, height: 844 }]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto('file:///home/anubhavg/Desktop/plugin-web/docs/backstage-comparison.html');
  await page.waitForTimeout(300);
  const res = await page.evaluate(AUDIT);
  findings[vp.name] = res;
  // Focus check on desktop only.
  if (vp.name === 'desktop') {
    await page.keyboard.press('Tab');
    findings.focusVisible = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return 'no focusable element';
      const s = getComputedStyle(el);
      return s.outlineStyle !== 'none' ? 'outline ok' : 'NO focus indicator';
    });
  }
  await page.close();
}
await browser.close();
let bad = 0;
for (const [k, v] of Object.entries(findings)) {
  const issues = [...(v.overflow || []), ...(v.contrast || []), ...(v.gridAlign || []), ...(v.headings || [])];
  if (typeof v === 'string') { console.log('==', k, ':', v); if (v.includes('NO') || v.includes('no focus')) bad++; continue; }
  if (issues.length) { console.log('==', k); issues.forEach((i) => console.log('  -', i)); bad++; }
  else console.log('==', k, 'CLEAN');
}
console.log(bad === 0 ? '\nALL CLEAN' : `\n${bad} viewport(s) with findings`);
