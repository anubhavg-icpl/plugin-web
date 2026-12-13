import dagre from '@dagrejs/dagre';
import type { Edge, Node } from '@xyflow/react';

export type ArchNodeKind = 'webapp' | 'service' | 'database' | 'queue' | 'cache' | 'cloud';

export interface ArchNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  kind: ArchNodeKind;
}

export type ArchNode = Node<ArchNodeData, 'arch'>;

export interface DiagramDocument {
  id: string;
  title: string;
  nodes: ArchNode[];
  edges: Edge[];
}

export const NODE_KIND_META: Record<
  ArchNodeKind,
  { label: string; accent: string; softBg: string }
> = {
  webapp: { label: 'Web App', accent: '#1e6af1', softBg: '#eef5ff' },
  service: { label: 'Service', accent: '#12a150', softBg: '#ecfdf3' },
  database: { label: 'Database', accent: '#7c3aed', softBg: '#f5f3ff' },
  queue: { label: 'Event Bus', accent: '#c27803', softBg: '#fefce8' },
  cache: { label: 'Storage', accent: '#e5484d', softBg: '#fef2f2' },
  cloud: { label: 'External', accent: '#52525b', softBg: '#f4f4f5' },
};

export const DEFAULT_DIAGRAM: DiagramDocument = {
  id: 'microkernel-overview',
  title: 'PluginWeb Microkernel Architecture',
  nodes: [
    {
      id: 'host',
      type: 'arch',
      position: { x: 260, y: 30 },
      data: { label: 'Host App Shell', subtitle: 'React 19 + Extension Tree', kind: 'webapp' },
    },
    {
      id: 'sdk',
      type: 'arch',
      position: { x: 260, y: 170 },
      data: { label: 'Frontend Plugin SDK', subtitle: 'Blueprints · ApiRef · RouteRef', kind: 'queue' },
    },
    {
      id: 'canvas',
      type: 'arch',
      position: { x: 40, y: 320 },
      data: { label: 'Diagram Canvas Plugin', subtitle: 'Archify-style React Flow', kind: 'service' },
    },
    {
      id: 'markdown',
      type: 'arch',
      position: { x: 470, y: 320 },
      data: { label: 'Markdown Visualizer', subtitle: 'GFM + ::diagram embeds', kind: 'service' },
    },
    {
      id: 'storage',
      type: 'arch',
      position: { x: 260, y: 460 },
      data: { label: 'Browser Storage & Catalog', subtitle: 'Zero-backend client persistence', kind: 'database' },
    },
  ],
  edges: [
    { id: 'e-host-sdk', source: 'host', target: 'sdk', label: 'resolves tree', animated: true },
    { id: 'e-sdk-canvas', source: 'sdk', target: 'canvas', label: 'Page + Nav' },
    { id: 'e-sdk-md', source: 'sdk', target: 'markdown', label: 'Page + Nav' },
    { id: 'e-canvas-store', source: 'canvas', target: 'storage', label: 'publish SVG', animated: true },
    { id: 'e-md-store', source: 'markdown', target: 'storage', label: 'read ArtifactApi', animated: true },
  ],
};

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Pure, deterministic SVG renderer for an architecture diagram.
 * Used both for vector export and for decoupled embedding inside Markdown documents.
 */
export function renderDiagramToSvg(doc: DiagramDocument): string {
  const nodeW = 210;
  const nodeH = 74;
  const pad = 40;

  if (doc.nodes.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 120" width="420" height="120"><rect width="420" height="120" rx="16" fill="#f4f4f5"/><text x="210" y="65" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" fill="#535358">Empty diagram</text></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const posMap = new Map<string, { x: number; y: number }>();
  for (const n of doc.nodes) {
    const x = n.position.x;
    const y = n.position.y;
    posMap.set(n.id, { x, y });
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + nodeW);
    maxY = Math.max(maxY, y + nodeH);
  }

  const width = Math.max(360, Math.round(maxX - minX + pad * 2));
  const height = Math.max(200, Math.round(maxY - minY + pad * 2));
  const ox = pad - minX;
  const oy = pad - minY;

  const edgesSvg = doc.edges
    .map((e) => {
      const s = posMap.get(e.source);
      const t = posMap.get(e.target);
      if (!s || !t) return '';
      const x1 = Math.round(s.x + ox + nodeW / 2);
      const y1 = Math.round(s.y + oy + nodeH);
      const x2 = Math.round(t.x + ox + nodeW / 2);
      const y2 = Math.round(t.y + oy);
      const midY = Math.round((y1 + y2) / 2);
      const label = typeof e.label === 'string' && e.label.trim() ? e.label.trim() : '';
      const labelSvg = label
        ? `<g><rect x="${Math.round((x1 + x2) / 2 - (label.length * 3.6 + 8))}" y="${midY - 10}" width="${Math.round(label.length * 7.2 + 16)}" height="20" rx="10" fill="#ffffff" stroke="#e4e4e7"/><text x="${Math.round((x1 + x2) / 2)}" y="${midY + 4}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" fill="#535358">${escXml(label)}</text></g>`
        : '';
      return `<path d="M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}" fill="none" stroke="#a1a1aa" stroke-width="1.75" marker-end="url(#arrow)"/>${labelSvg}`;
    })
    .join('');

  const nodesSvg = doc.nodes
    .map((n) => {
      const x = Math.round(n.position.x + ox);
      const y = Math.round(n.position.y + oy);
      const meta = NODE_KIND_META[n.data.kind] ?? NODE_KIND_META.service;
      return `<g transform="translate(${x},${y})">
        <rect width="${nodeW}" height="${nodeH}" rx="14" fill="#ffffff" stroke="#d4d4d8" stroke-width="1.25"/>
        <rect x="0" y="0" width="6" height="${nodeH}" rx="3" fill="${meta.accent}"/>
        <text x="18" y="23" font-family="system-ui,sans-serif" font-size="10" font-weight="600" fill="${meta.accent}">${escXml(meta.label.toUpperCase())}</text>
        <text x="18" y="43" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#18181b">${escXml(n.data.label)}</text>
        ${n.data.subtitle ? `<text x="18" y="60" font-family="system-ui,sans-serif" font-size="11" fill="#535358">${escXml(n.data.subtitle)}</text>` : ''}
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#71717a"/>
      </marker>
    </defs>
    <rect width="${width}" height="${height}" rx="16" fill="#fafafa"/>
    ${edgesSvg}
    ${nodesSvg}
  </svg>`;
}

/** Fixed node footprint for layout math: the ArchNode card is ~205px wide,
 *  ~96px tall at max content (kind row + label + subtitle). */
const LAYOUT_NODE_W = 205;
const LAYOUT_NODE_H = 96;

/** Ranks nodes left-to-right along their edges (dagre), de-overlapping
 *  positions so the diagram rearranges itself instead of relying on manual
 *  dragging. Returns new nodes; ids, data, and edges are untouched. */
export function autoLayout(
  nodes: Array<Node & { type?: string }>,
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
): ArchNode[] {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: direction, nodesep: 40, ranksep: 90, marginx: 24, marginy: 24 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodes) g.setNode(n.id, { width: LAYOUT_NODE_W, height: LAYOUT_NODE_H });
  for (const e of edges) {
    if (nodes.some((n) => n.id === e.source) && nodes.some((n) => n.id === e.target)) {
      g.setEdge(e.source, e.target);
    }
  }
  dagre.layout(g);
  return nodes.map((n) => {
    const pos = g.node(n.id);
    return {
      ...n,
      position: { x: pos.x - LAYOUT_NODE_W / 2, y: pos.y - LAYOUT_NODE_H / 2 },
    } as ArchNode;
  });
}
