import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { artifactCatalogApiRef } from '@plugin-web/frontend-plugin-api';
import { createPluginTestHarness, renderInTestApp } from '@plugin-web/plugin-harness';
import {
  extractHeadings,
  markdownVisualizerPlugin,
  parseMarkdownSegments,
  renderSanitizedHtml,
} from '../src';

afterEach(() => cleanup());

describe('markdown-visualizer plugin', () => {
  it('sanitizes XSS payloads and extracts headings outside fenced code blocks', () => {
    const html = renderSanitizedHtml('# Hello\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('href="javascript:');

    const headings = extractHeadings('# Intro\n```md\n# Fake Heading\n```\n## Real Section');
    expect(headings.map((h) => h.text)).toEqual(['Intro', 'Real Section']);
  });

  it('splits ::diagram[id] directives cleanly without treating code fences as embeds', () => {
    const segments = parseMarkdownSegments('# Doc\n\n::diagram[my-arch]\n\n```\n::diagram[ignored]\n```');
    expect(segments.filter((s) => s.type === 'diagram')).toEqual([
      { type: 'diagram', artifactId: 'my-arch' },
    ]);
  });

  it('renders live embedded diagrams from ArtifactCatalogApi without importing diagram-canvas', async () => {
    const harness = createPluginTestHarness({ plugins: [markdownVisualizerPlugin] });
    harness.assertHealthy();

    const catalog = harness.apis.get(artifactCatalogApiRef)!;
    await catalog.save({
      id: 'microkernel-overview',
      kind: 'diagram',
      title: 'Injected Test Diagram',
      summary: '3 nodes · 2 edges',
      previewSvg: '<svg xmlns="http://www.w3.org/2000/svg"><text>Live Vector Diagram</text></svg>',
      data: {},
    });

    renderInTestApp(harness, '/markdown');
    expect(await screen.findByText('Injected Test Diagram')).toBeInTheDocument();
    expect(screen.getByText('Live Vector Diagram')).toBeInTheDocument();
  });
});
