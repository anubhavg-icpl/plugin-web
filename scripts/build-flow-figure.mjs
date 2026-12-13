// Builds the executive architecture-flow figure (inline SVG) for
// docs/backstage-comparison.html: two aligned panels (plugin-web blue,
// Backstage amber), directed arrows, trust-boundary zones, and a
// security-posture strip per panel. Geometry is computed, not hand-placed,
// so both panels share exact layer Y coordinates.
import { readFileSync, writeFileSync } from 'node:fs';

const W = 1240;
const H = 1056;
const INK = '#1c1917';
const SOFT = '#57534e';
const FAINT = '#8a817b';
const RULE = '#d6d3d1';
const PAPER = '#fafaf9';
const PW = '#1a52d2';
const PW_LINE = '#c27803'.replace(/.*/, '#1a52d2');
const BTS = '#92400e';
const BTS_LINE = '#c27803';
const ZONE = '#a8a29e';
const DISPLAY = 'Space Grotesk, Inter, sans-serif';
const BODY = 'Inter, sans-serif';
const MONO = 'JetBrains Mono, ui-monospace, Menlo, monospace';

// ---- Icons: 26x26 stroke glyphs, one consistent 1.6px stroke. ----
const icons = {
  user: (x, y, c) => `<circle cx="${x + 13}" cy="${y + 9}" r="5.4" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M ${x + 3.5} ${y + 22.5} c 0 -5.6 4.2 -9 9.5 -9 s 9.5 3.4 9.5 9" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
  window: (x, y, c) => `<rect x="${x + 2}" y="${y + 3}" width="22" height="20" rx="3" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M ${x + 2} ${y + 9} h 22" stroke="${c}" stroke-width="1.6"/><circle cx="${x + 6.4}" cy="${y + 6}" r="1.1" fill="${c}"/><circle cx="${x + 9.8}" cy="${y + 6}" r="1.1" fill="${c}"/>`,
  grid: (x, y, c) => `<rect x="${x + 2.5}" y="${y + 2.5}" width="8.4" height="8.4" rx="2" fill="none" stroke="${c}" stroke-width="1.6"/><rect x="${x + 15}" y="${y + 2.5}" width="8.4" height="8.4" rx="2" fill="none" stroke="${c}" stroke-width="1.6"/><rect x="${x + 2.5}" y="${y + 15}" width="8.4" height="8.4" rx="2" fill="none" stroke="${c}" stroke-width="1.6"/><rect x="${x + 15}" y="${y + 15}" width="8.4" height="8.4" rx="2" fill="none" stroke="${c}" stroke-width="1.6"/>`,
  tree: (x, y, c) => `<rect x="${x + 2}" y="${y + 2}" width="9" height="7" rx="1.8" fill="none" stroke="${c}" stroke-width="1.6"/><rect x="${x + 2}" y="${y + 17}" width="9" height="7" rx="1.8" fill="none" stroke="${c}" stroke-width="1.6"/><rect x="${x + 15}" y="${y + 9.5}" width="9" height="7" rx="1.8" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M ${x + 6.5} ${y + 9} v 5 M ${x + 11.5} ${y + 12.5} h 3.5" stroke="${c}" stroke-width="1.6" fill="none"/>`,
  spokes: (x, y, c) => `<circle cx="${x + 13}" cy="${y + 13}" r="4.2" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M ${x + 13} ${y + 1.5} v 5 M ${x + 13} ${y + 19.5} v 5 M ${x + 1.5} ${y + 13} h 5 M ${x + 19.5} ${y + 13} h 5" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
  cylinder: (x, y, c) => `<ellipse cx="${x + 13}" cy="${y + 6}" rx="9" ry="3.6" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M ${x + 4} ${y + 6} v 13.5 c 0 2 4 3.6 9 3.6 s 9 -1.6 9 -3.6 V ${y + 6}" fill="none" stroke="${c}" stroke-width="1.6"/>`,
  cloud: (x, y, c) => `<path d="M ${x + 6} ${y + 19} h 14.5 a 4.5 4.5 0 0 0 0.4 -9 a 7 7 0 0 0 -13.4 -2.2 a 5 5 0 0 0 -1.5 11.2 z" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>`,
  hex: (x, y, c) => `<path d="M ${x + 13} ${y + 2} l 9.6 5.5 v 11 l -9.6 5.5 l -9.6 -5.5 v -11 z" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${x + 13}" cy="${y + 13}" r="3" fill="none" stroke="${c}" stroke-width="1.6"/>`,
};

// ---- Layer grid (shared Y for both panels — the "layer by layer" promise). ----
const ROWS = [
  { key: 'actor', y: 30, h: 60 },
  { key: 'shell', y: 142, h: 80 },
  { key: 'plugins', y: 266, h: 80 },
  { key: 'composition', y: 390, h: 80 },
  { key: 'apis', y: 514, h: 80 },
  { key: 'data', y: 638, h: 80 },
  { key: 'runtime', y: 762, h: 80 },
];
const SPINE_LABELS = {
  shell: 'SHELL', plugins: 'PLUGINS', composition: 'COMPOSITION',
  apis: 'APIS · DI', data: 'DATA', runtime: 'RUNTIME',
};

const BOX_W = 444;
const panels = {
  pw: {
    x: 84, center: 320, ink: PW, line: PW, icon: PW,
    rows: {
      actor: { icon: 'user', title: 'Visitor', sub: 'any modern browser' },
      shell: { icon: 'window', title: 'App Shell Host', sub: 'sidebar · palette · toasts · themes', sub2: 'per-plugin error boundaries' },
      plugins: { icon: 'grid', title: 'Frontend Plugins + Runtime ESM', sub: 'createFrontendPlugin · Blueprints', sub2: 'browser ESM hot-mount — zero rebuild' },
      composition: { icon: 'tree', title: 'Extension Tree', sub: 'resolveAppTree — resolved in the browser', sub2: 'inputs · attachments · error isolation' },
      apis: { icon: 'spokes', title: 'ApiRegistry · ApiRef DI', sub: 'storage · notifications · theme · catalog', sub2: 'browser-default implementations' },
      data: { icon: 'cylinder', title: 'localStorage', sub: 'plugin-web:<bucket>:<key> buckets', sub2: 'per-browser · ephemeral · private' },
      runtime: { icon: 'cloud', title: 'Static Hosting — Pages / CDN', sub: 'Bun-only toolchain · ~0.2 s builds', sub2: 'app-config.json + storage merge at boot' },
    },
    arrows: {
      'actor→shell': 'opens',
      'shell→plugins': 'renders',
      'plugins→composition': 'attach extensions',
      'composition→apis': 'resolves against',
      'apis→data': 'reads / writes buckets',
      'data→runtime': 'sits on',
    },
    zones: [
      { from: 'shell', to: 'data', label: 'BROWSER · ZERO BACKEND' },
    ],
    posture: [
      ['Secrets', 'none — nothing sensitive reaches the browser'],
      ['Data', 'per-browser localStorage · ephemeral'],
      ['Attack surface', 'static files only — no server to attack'],
      ['Offline', 'fully capable after first load'],
    ],
  },
  bts: {
    x: 684, center: 920, ink: BTS, line: BTS_LINE, icon: BTS,
    rows: {
      actor: { icon: 'user', title: 'Engineer', sub: 'browser session · SSO' },
      shell: { icon: 'window', title: 'Backstage App Portal', sub: 'legacy MUI app (production)', sub2: 'new frontend system — alpha' },
      plugins: { icon: 'grid', title: 'Frontend + Backend Plugins (162)', sub: '20+ auth providers · 20+ catalog ingesters', sub2: 'backend-plugin-api · ServiceRef' },
      composition: { icon: 'tree', title: 'Extension Tree + Service Graph', sub: 'frontend tree mirrors plugin-web design', sub2: 'service registry · federation remotes' },
      apis: { icon: 'spokes', title: 'ServiceRef · Core Services', sub: 'identity · discovery · config · events', sub2: 'permissions · i18n · audit' },
      data: { icon: 'cylinder', title: 'PostgreSQL + Redis', sub: 'catalog store · search index · sessions', sub2: 'shared · durable · multi-user' },
      runtime: { icon: 'hex', title: 'Node Services — Docker / K8s', sub: 'yarn 4 + Node 24 · Helm charts', sub2: 'app-config.yaml layering' },
    },
    arrows: {
      'actor→shell': 'SSO session',
      'shell→plugins': 'HTTP APIs',
      'plugins→composition': 'wired via',
      'composition→apis': 'resolves against',
      'apis→data': 'SQL',
      'data→runtime': 'runs on',
    },
    zones: [
      { from: 'shell', to: 'shell', label: 'BROWSER' },
      { from: 'plugins', to: 'runtime', label: 'NODE.JS BACKEND' },
    ],
    posture: [
      ['Secrets', 'server-side vaulting · backend proxy'],
      ['Data', 'Postgres + Redis · shared and durable'],
      ['Identity', '20+ SSO providers · RBAC · audit'],
      ['Offline', 'none — every page needs the backend'],
    ],
  },
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function box(p, row) {
  const r = ROWS.find((x) => x.key === row.key);
  const d = p.rows[row.key];
  const x = p.center - BOX_W / 2;
  const y = r.y;
  const titleSize = row.key === 'actor' ? 14 : 15;
  const parts = [];
  parts.push(`<rect x="${x}" y="${y}" width="${BOX_W}" height="${r.h}" rx="12" fill="#ffffff" stroke="${p.ink}" stroke-width="1.1" stroke-opacity="0.55"/>`);
  parts.push(icons[d.icon](x + 16, y + Math.round((r.h - 26) / 2), p.ink));
  const tx = x + 54;
  if (d.sub2) {
    parts.push(`<text x="${tx}" y="${y + 30}" font-family="${DISPLAY}" font-size="${titleSize}" font-weight="600" letter-spacing="-0.2" fill="${INK}">${esc(d.title)}</text>`);
    parts.push(`<text x="${tx}" y="${y + 48}" font-family="${BODY}" font-size="11.5" fill="${SOFT}">${esc(d.sub)}</text>`);
    parts.push(`<text x="${tx}" y="${y + 63}" font-family="${BODY}" font-size="11.5" fill="${FAINT}">${esc(d.sub2)}</text>`);
  } else {
    parts.push(`<text x="${tx}" y="${y + (row.key === 'actor' ? 32 : 34)}" font-family="${DISPLAY}" font-size="${titleSize}" font-weight="600" letter-spacing="-0.2" fill="${INK}">${esc(d.title)}</text>`);
    parts.push(`<text x="${tx}" y="${y + (row.key === 'actor' ? 50 : 52)}" font-family="${BODY}" font-size="11.5" fill="${SOFT}">${esc(d.sub)}</text>`);
  }
  return parts.join('\n  ');
}

function arrow(p, fromKey, toKey, label) {
  const a = ROWS.find((r) => r.key === fromKey);
  const b = ROWS.find((r) => r.key === toKey);
  const x = p.center;
  const y1 = a.y + a.h;
  const y2 = b.y;
  const mid = (y1 + y2) / 2;
  const labelLeft = fromKey === 'actor';
  const labelAttrs = labelLeft ? `x="${x - 12}" text-anchor="end"` : `x="${x + 12}"`;
  return `  <line x1="${x}" y1="${y1 + 3}" x2="${x}" y2="${y2 - 8}" stroke="${p.line}" stroke-width="1.8" marker-end="url(#ah-${p === panels.pw ? 'pw' : 'bts'})"/>
  <text ${labelAttrs} y="${mid + 4}" font-family="${MONO}" font-size="11" font-weight="600" fill="${p.ink}">${esc(label)}</text>`;
}

function zone(p, z) {
  const a = ROWS.find((r) => r.key === z.from);
  const b = ROWS.find((r) => r.key === z.to);
  const x = p.center - BOX_W / 2 - 14;
  const y = a.y - 14;
  const w = BOX_W + 28;
  const h = b.y + b.h + 12 - y;
  return `  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${p.ink}" fill-opacity="0.03" stroke="${ZONE}" stroke-width="1.1" stroke-dasharray="6 5"/>
  <text x="${x + w - 12}" y="${y - 7}" text-anchor="end" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="0.8" fill="${p.ink}">${esc(z.label)}</text>`;
}

function spine() {
  const parts = [];
  for (const r of ROWS) {
    const label = SPINE_LABELS[r.key];
    if (!label) continue;
    const cy = r.y + r.h / 2;
    parts.push(`  <line x1="${panels.pw.center + BOX_W / 2}" y1="${cy}" x2="${panels.bts.center - BOX_W / 2}" y2="${cy}" stroke="${RULE}" stroke-width="1" stroke-dasharray="2 5"/>`);
    parts.push(`  <text x="620" y="${cy + 3.5}" text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="0.8" fill="${FAINT}">${label}</text>`);
  }
  return parts.join('\n');
}

function posture(p) {
  const x = p.center - BOX_W / 2;
  const y = 872;
  const w = BOX_W + 28;
  const rows = p.posture
    .map((r, i) => {
      const ry = y + 46 + i * 32;
      return `  <text x="${x + 16}" y="${ry}" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="0.3" fill="${p.ink}">${esc(r[0].toUpperCase())}</text>
  <text x="${x + 138}" y="${ry}" font-family="${BODY}" font-size="12.5" fill="${SOFT}">${esc(r[1])}</text>`;
    })
    .join('\n');
  return `  <rect x="${x}" y="${y}" width="${w}" height="176" rx="14" fill="#ffffff" stroke="${RULE}" stroke-width="1.2"/>
  <text x="${x + 16}" y="${y + 28}" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="1.1" fill="${INK}">SECURITY POSTURE</text>
  <line x1="${x + 16}" y1="${y + 38}" x2="${x + w - 16}" y2="${y + 38}" stroke="${RULE}" stroke-width="1"/>
${rows}`;
}

const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="flowTitle flowDesc" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">
  <title id="flowTitle">Architecture flow: plugin-web versus Backstage, layer by layer</title>
  <desc id="flowDesc">Two aligned architecture stacks. plugin-web resolves every layer inside the browser behind a zero-backend boundary; Backstage concentrates trust in a Node.js backend zone with Postgres and Redis. Each panel ends with a security posture strip.</desc>
  <defs>
    <marker id="ah-pw" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="${PW}"/></marker>
    <marker id="ah-bts" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="${BTS_LINE}"/></marker>
  </defs>
  <rect x="0" y="0" width="${W}" height="${H}" fill="${PAPER}" rx="0"/>
  <text x="84" y="21" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="1" fill="${PW}">PLUGIN-WEB</text>
  <text x="${W - 84}" y="21" text-anchor="end" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="1" fill="${BTS}">BACKSTAGE</text>
${zone(panels.pw, panels.pw.zones[0])}
${zone(panels.bts, panels.bts.zones[0])}
${zone(panels.bts, panels.bts.zones[1])}
${Object.values(panels.pw.rows).map((_, i) => box(panels.pw, { key: ROWS[i].key })).join('\n')}
${Object.values(panels.bts.rows).map((_, i) => box(panels.bts, { key: ROWS[i].key })).join('\n')}
${Object.entries(panels.pw.arrows).map(([k, l]) => arrow(panels.pw, ...k.split('→'), l)).join('\n')}
${Object.entries(panels.bts.arrows).map(([k, l]) => arrow(panels.bts, ...k.split('→'), l)).join('\n')}
${spine()}
${posture(panels.pw)}
${posture(panels.bts)}
</svg>`;

// Inject into the comparison page between the figure markers.
const htmlPath = 'docs/backstage-comparison.html';
let html = readFileSync(htmlPath, 'utf8');
const START = '<!--FLOW-FIGURE-START-->';
const END = '<!--FLOW-FIGURE-END-->';
const hasMarkers = html.includes(START) && html.includes(END);
if (hasMarkers) {
  const before = html.slice(0, html.indexOf(START) + START.length);
  const after = html.slice(html.indexOf(END));
  html = `${before}\n<div class="flow-figure" role="figure" aria-label="Architecture flow comparison figure">\n${svg}\n</div>\n${END}`;
  writeFileSync(htmlPath, html);
  console.log(`Injected ${(svg.length / 1024).toFixed(1)} KB SVG figure into ${htmlPath}`);
} else {
  writeFileSync('docs/diagrams/flow-figure.svg', svg);
  console.log(`Markers not found in ${htmlPath}; wrote docs/diagrams/flow-figure.svg (${(svg.length / 1024).toFixed(1)} KB)`);
}
