import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: false,
});

export interface MarkdownHeading {
  level: number;
  text: string;
  slug: string;
}

export interface MarkdownStats {
  words: number;
  lines: number;
  readingMinutes: number;
}

export type MarkdownSegment =
  | { type: 'html'; html: string }
  | { type: 'diagram'; artifactId: string };

export const STARTER_MARKDOWN = `# PluginWeb Architecture Guide

Welcome to the **TechDocs-inspired Markdown Visualizer** plugin. Everything runs **100% in your browser** — zero backend servers required.

## Core Design Principles

- **Backstage-style Extension Tree**: Plugins attach declarative blueprints (\`PageBlueprint\`, \`NavItemBlueprint\`, \`ApiBlueprint\`, \`CommandBlueprint\`) to host extension points.
- **Typed Dependency Injection**: Plugins consume \`ApiRef<T>\` contracts via \`useApi()\`, never concrete implementations.
- **Harness-First Development**: Every plugin runs and passes automated tests inside \`@plugin-web/plugin-harness\` before plugging into the app shell.

## Embedded Architecture Diagram

Below is a live, decoupled embed pulled from \`artifactCatalogApiRef\` — **zero imports** between plugins!

::diagram[microkernel-overview]

## Blueprints Reference

| Blueprint | Attachment Point | Purpose |
| :--- | :--- | :--- |
| \`PageBlueprint\` | \`app/root → routes\` | Contributes a routed page wrapped in an error boundary |
| \`NavItemBlueprint\` | \`app/root → nav\` | Adds an ordered sidebar navigation item |
| \`ApiBlueprint\` | \`app/root → apis\` | Registers a typed \`ApiRef\` service implementation |
| \`CommandBlueprint\` | \`app/root → commands\` | Adds an action to the global \`Ctrl/Cmd+K\` palette |

## Authoring Checklist

- [x] Scaffold plugin with \`bun run create-plugin -- my-plugin\`
- [x] Verify in standalone harness with \`bun run harness -- my-plugin\`
- [x] Write isolated Vitest specs using \`createPluginTestHarness\`
- [ ] Register one line in \`packages/app/src/plugins.ts\`

> **Tip:** Open **Diagram Canvas**, edit any node, and click **Publish** — the embedded architecture diagram above updates automatically.

\`\`\`ts
import { createFrontendPlugin, PageBlueprint } from '@plugin-web/frontend-plugin-api';

export const myPlugin = createFrontendPlugin({
  id: 'my-plugin',
  extensions: [
    PageBlueprint.make({
      name: 'main',
      params: { defaultPath: '/my', defaultTitle: 'My Tool', element: <MyPage /> },
    }),
  ],
});
\`\`\`
`;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-');
}

/** Extracts headings outside fenced code blocks for the Table of Contents. */
export function extractHeadings(source: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  let inFence = false;
  for (const line of source.split('\n')) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,4})\s+(.+)$/.exec(line);
    if (match && match[1] && match[2]) {
      const text = match[2].replace(/[`*_~]/g, '').trim();
      headings.push({
        level: match[1].length,
        text,
        slug: slugify(text),
      });
    }
  }
  return headings;
}

export function getDocumentStats(source: string): MarkdownStats {
  const trimmed = source.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = source ? source.split('\n').length : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, lines, readingMinutes };
}

/** Renders sanitized HTML for a Markdown chunk, upgrading GFM task lists and heading anchor ids. */
export function renderSanitizedHtml(markdownChunk: string): string {
  const rawHtml = md.render(markdownChunk);
  const withTasks = rawHtml
    .replace(/<li>\[x\]\s*/gi, '<li class="md-task"><input type="checkbox" checked disabled /> ')
    .replace(/<li>\[\s\]\s*/gi, '<li class="md-task"><input type="checkbox" disabled /> ');
  const withIds = withTasks.replace(
    /<h([1-4])>(.*?)<\/h\1>/g,
    (_, level: string, inner: string) => {
      const plain = inner.replace(/<[^>]+>/g, '');
      return `<h${level} id="${slugify(plain)}">${inner}</h${level}>`;
    },
  );
  return DOMPurify.sanitize(withIds, { USE_PROFILES: { html: true } });
}

const DIAGRAM_LINE_RE = /^\s*::diagram\[([a-z0-9-_]+)\]\s*$/i;

/**
 * Splits Markdown into sanitized HTML segments and `::diagram[id]` embed blocks.
 */
export function parseMarkdownSegments(source: string): MarkdownSegment[] {
  const lines = source.split('\n');
  const segments: MarkdownSegment[] = [];
  let buffer: string[] = [];
  let inFence = false;

  const flush = () => {
    const chunk = buffer.join('\n').trim();
    if (chunk) {
      segments.push({ type: 'html', html: renderSanitizedHtml(chunk) });
    }
    buffer = [];
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      buffer.push(line);
      continue;
    }
    if (!inFence) {
      const match = DIAGRAM_LINE_RE.exec(line);
      if (match && match[1]) {
        flush();
        segments.push({ type: 'diagram', artifactId: match[1] });
        continue;
      }
    }
    buffer.push(line);
  }
  flush();

  return segments;
}

export function sanitizeSvg(svg: string): string {
  return DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true } });
}
