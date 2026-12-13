import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { artifactCatalogApiRef } from '@plugin-web/frontend-plugin-api';
import { createPluginTestHarness, renderInTestApp } from '@plugin-web/plugin-harness';
import { DEFAULT_DIAGRAM, autoLayout, diagramCanvasPlugin, renderDiagramToSvg } from '../src';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
});

afterEach(() => cleanup());

describe('diagram-canvas plugin', () => {
  it('renders deterministic sanitized SVG from diagram model', () => {
    const svg = renderDiagramToSvg(DEFAULT_DIAGRAM);
    expect(svg).toContain('<svg');
    expect(svg).toContain('Host App Shell');
    expect(svg).toContain('Markdown Visualizer');
  });

  it('auto-layouts every node into finite, non-overlapping ranked positions', () => {
    const layouted = autoLayout(DEFAULT_DIAGRAM.nodes, DEFAULT_DIAGRAM.edges);
    expect(layouted).toHaveLength(DEFAULT_DIAGRAM.nodes.length);

    const W = 205;
    const H = 96;
    const boxes = layouted.map((n) => ({
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      w: W,
      h: H,
    }));

    for (const b of boxes) {
      expect(Number.isFinite(b.x)).toBe(true);
      expect(Number.isFinite(b.y)).toBe(true);
    }

    // No two nodes may overlap after layout.
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const c = boxes[j]!;
        const overlaps = a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
        expect(overlaps).toBe(false);
      }
    }

    // Ranks flow left-to-right: every edge source sits left of its target.
    for (const e of DEFAULT_DIAGRAM.edges) {
      const src = boxes.find((b) => b.id === e.source)!;
      const tgt = boxes.find((b) => b.id === e.target)!;
      expect(src.x + W).toBeLessThanOrEqual(tgt.x + 1);
    }
  });

  it('registers extensions, renders studio in harness, adds nodes, and publishes to ArtifactCatalogApi', async () => {
    const harness = createPluginTestHarness({ plugins: [diagramCanvasPlugin] });
    harness.assertHealthy();

    expect(harness.tree.find('diagram-canvas/page/main')).toBeDefined();
    expect(harness.tree.find('diagram-canvas/nav-item/nav')).toBeDefined();
    expect(harness.tree.find('diagram-canvas/command/publish-starter')).toBeDefined();

    renderInTestApp(harness, '/diagrams');
    expect(await screen.findByText('Diagram Canvas')).toBeInTheDocument();

    // Add a Service node via palette
    fireEvent.click(screen.getByRole('button', { name: 'Service' }));
    expect(screen.getByText(/6 nodes/)).toBeInTheDocument();

    // Publish to catalog
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(async () => {
      const catalog = harness.apis.get(artifactCatalogApiRef)!;
      const saved = await catalog.get('microkernel-overview');
      expect(saved).toBeDefined();
      expect(saved?.kind).toBe('diagram');
      expect(saved?.previewSvg).toContain('<svg');
    });
  });
});
