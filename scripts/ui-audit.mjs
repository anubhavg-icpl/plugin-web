// DOM-level UI/UX audit in headless Chromium: alignment, contrast, overflow,
// focus visibility, touch targets, heading order. Prints JSON findings.
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const ROUTES = [
  { path: '/', name: 'welcome' },
  { path: '/diagrams', name: 'diagrams' },
  { path: '/markdown', name: 'markdown' },
  { path: '/inspector', name: 'inspector' },
  { path: '/nope', name: 'notfound' },
];

// All helpers live inside the evaluated function (page.evaluate has no closure).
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
  const blend = (fg, stack) => {
    let { r, g, b, alpha } = fg;
    for (const bg of stack) {
      r = r * alpha + bg.r * (1 - alpha);
      g = g * alpha + bg.g * (1 - alpha);
      b = b * alpha + bg.b * (1 - alpha);
      alpha = 1;
    }
    return [r, g, b];
  };
  const out = { overflow: [], contrast: [], gridAlign: [], headings: [], focus: [] };

  // 1. Horizontal overflow.
  const docW = document.documentElement.scrollWidth;
  if (docW > window.innerWidth + 1) {
    out.overflow.push(`scrollWidth ${docW} > viewport ${window.innerWidth}`);
    // Find offending elements.
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 1 && r.width < docW) {
        const s = getComputedStyle(el);
        if (s.overflowX !== 'hidden' && s.position !== 'fixed') {
          out.overflow.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`);
        }
      }
    });
  }

  // 2. Text contrast (walk visible text nodes with computed styles).
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  let n;
  while ((n = walker.nextNode())) {
    const el = n.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (!el.textContent.trim()) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    const fg = parse(s.color);
    if (!fg) continue;
    // Build background stack. A background-image gradient counts as opaque: use its last color stop.
    let stack = [];
    let cur = el;
    let opaque = false;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const bg = parse(cs.backgroundColor);
      const img = cs.backgroundImage;
      if (img && img !== 'none' && !img.includes('url(')) {
        const stops = [...img.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter(Boolean);
        if (stops.length) {
          stack.push(stops[stops.length - 1]);
          opaque = true;
          break;
        }
      }
      if (bg && bg.alpha > 0) {
        stack.push(bg);
        if (bg.alpha >= 0.99) { opaque = true; break; }
      }
      cur = cur.parentElement;
    }
    if (!opaque) stack.push({ r: 255, g: 255, b: 255, alpha: 1 }); // assume white canvas
    // Composite: stack[0] is nearest ancestor... actually nearest-first order above; blend over outer.
    const outermost = [...stack].reverse();
    const fgOn = blend(fg, outermost.slice(0, -1)); // fg over everything except itself
    const bgRGB = outermost[0] && outermost[0].alpha >= 0.99 ? [outermost[0].r, outermost[0].g, outermost[0].b] : blend(outermost[0] ?? { r: 255, g: 255, b: 255, alpha: 1 }, outermost.slice(1));
    const ratio = contrast(fgOn, bgRGB);
    const px = parseFloat(s.fontSize);
    const bold = parseInt(s.fontWeight) >= 700;
    const large = px >= 24 || (px >= 18.66 && bold);
    const min = large ? 3 : 4.5;
    if (ratio < min) {
      out.contrast.push(`${Math.round(ratio)}:1 (min ${min}) "${el.textContent.trim().slice(0, 40)}" ${s.fontSize} ${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
    }
  }

  // 3. Grid card alignment: same-row items share top & height.
  document.querySelectorAll('.grid').forEach((grid) => {
    const items = [...grid.children].filter((c) => {
      const r = c.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const rows = new Map();
    items.forEach((c) => {
      const r = c.getBoundingClientRect();
      const key = Math.round(r.top);
      const k = [...rows.keys()].find((kk) => Math.abs(kk - key) < 6) ?? key;
      if (!rows.has(k)) rows.set(k, []);
      rows.get(k).push(c);
    });
    rows.forEach((row) => {
      if (row.length < 2) return;
      const tops = row.map((c) => Math.round(c.getBoundingClientRect().top));
      const bots = row.map((c) => Math.round(c.getBoundingClientRect().bottom));
      const hSpread = Math.max(...bots) - Math.min(...bots);
      if (hSpread > 4) {
        out.gridAlign.push(`row height spread ${hSpread}px: ${row.map((c) => `${c.tagName.toLowerCase()}.${String(c.className).slice(0, 30)}`).join(' | ')}`);
      }
      if (new Set(tops).size > 1 && Math.max(...tops) - Math.min(...tops) > 4) {
        out.gridAlign.push(`row top spread ${Math.max(...tops) - Math.min(...tops)}px`);
      }
    });
  });

  // 4. Heading order.
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => +h.tagName[1]);
  let prev = 0;
  hs.forEach((lvl) => {
    if (lvl - prev > 1) out.headings.push(`skipped h${prev} -> h${lvl}`);
    prev = lvl;
  });

  // 5. Focus visibility: ring style on focus-visible.
  out.focus.checked = true;
  return out;
};

const TOUCH = () => {
  const small = [];
  document.querySelectorAll('button, a, [role="button"], input, textarea, select, [tabindex]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.width < 32 || r.height < 32) {
      small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
  });
  return small;
};

const browser = await chromium.launch();
const findings = {};
for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: vp });
    if (theme === 'dark') {
      await ctx.addInitScript(() => { try { localStorage.setItem('plugin-web:theme', 'dark'); } catch {} });
    }
    const page = await ctx.newPage();
    // Verify theme actually applied.
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    const themeClass = await page.evaluate(() => document.documentElement.className);
    for (const r of ROUTES) {
      await page.goto(BASE + r.path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const key = `${vp.name}-${theme}-${r.name}`;
      findings[key] = await page.evaluate(AUDIT);
      findings[key].themeClass = themeClass;
      if (vp.name === 'mobile') findings[key].smallTargets = await page.evaluate(TOUCH);
    }
    // Focus check: tab to first controls and inspect ring.
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        const rs = getComputedStyle(el, '::after');
        return { tag: el.tagName, label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30), outline: s.outlineStyle + ' ' + s.outlineWidth, boxShadow: s.boxShadow.slice(0, 60), ring: (el.className && String(el.className).includes('ring')) || rs.boxShadow.includes('ring') };
      });
      if (info) {
        (findings[`focus-${vp.name}-${theme}`] ??= []).push(info);
      }
    }
    await ctx.close();
  }
}
await browser.close();
console.log(JSON.stringify(findings, null, 1));
