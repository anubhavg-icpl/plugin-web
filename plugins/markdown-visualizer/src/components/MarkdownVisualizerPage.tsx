import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Code2,
  Download,
  Heading2,
  Italic,
  Network,
  Quote,
  RotateCcw,
  Table2,
} from 'lucide-react';
import {
  artifactCatalogApiRef,
  notificationApiRef,
  storageApiRef,
  useApi,
  type ArtifactRecord,
} from '@plugin-web/frontend-plugin-api';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  EmptyState,
  PageHeader,
  PageShell,
  SplitPane,
  Tabs,
  Toolbar,
} from '@plugin-web/ui-kit';
import {
  STARTER_MARKDOWN,
  extractHeadings,
  getDocumentStats,
  parseMarkdownSegments,
  renderSanitizedHtml,
  sanitizeSvg,
} from '../markdown';
import '../styles/prose.css';

type ViewMode = 'split' | 'editor' | 'preview';
const STORAGE_KEY = 'active-markdown';

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function MarkdownVisualizerPage() {
  const storage = useApi(storageApiRef);
  const catalog = useApi(artifactCatalogApiRef);
  const notifications = useApi(notificationApiRef);

  const [source, setSource] = useState(STARTER_MARKDOWN);
  const [mode, setMode] = useState<ViewMode>('split');
  const [diagrams, setDiagrams] = useState<ArtifactRecord[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hydratedRef = useRef(false);

  // Restore saved Markdown document.
  useEffect(() => {
    let active = true;
    void storage
      .forBucket('markdown-visualizer')
      .get<string>(STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (typeof saved === 'string' && saved.length > 0) {
          setSource(saved);
        }
        hydratedRef.current = true;
      });
    return () => {
      active = false;
    };
  }, [storage]);

  // Persist edits.
  useEffect(() => {
    if (!hydratedRef.current) return;
    const t = setTimeout(() => {
      void storage.forBucket('markdown-visualizer').set(STORAGE_KEY, source);
    }, 250);
    return () => clearTimeout(t);
  }, [source, storage]);

  // Observe decoupled diagram artifacts via ArtifactCatalogApi (no cross-plugin imports!).
  useEffect(() => {
    let active = true;
    const load = () => {
      void catalog.list('diagram').then((items) => {
        if (active) setDiagrams(items);
      });
    };
    load();
    const unsub = catalog.subscribe(load);
    return () => {
      active = false;
      unsub();
    };
  }, [catalog]);

  const diagramMap = useMemo(() => new Map(diagrams.map((d) => [d.id, d])), [diagrams]);
  const segments = useMemo(() => parseMarkdownSegments(source), [source]);
  const headings = useMemo(() => extractHeadings(source), [source]);
  const stats = useMemo(() => getDocumentStats(source), [source]);
  const fullHtml = useMemo(() => renderSanitizedHtml(source), [source]);

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setSource((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? source.length;
    const end = el.selectionEnd ?? source.length;
    const next = source.slice(0, start) + snippet + source.slice(end);
    setSource(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const insertLatestDiagram = () => {
    const latest = diagrams[0];
    const targetId = latest?.id ?? 'microkernel-overview';
    insertSnippet(`\n::diagram[${targetId}]\n`);
    notifications.post({
      message: latest
        ? `Embedded diagram "${latest.title}"`
        : 'Inserted ::diagram[microkernel-overview] placeholder — publish a diagram to populate it',
      severity: 'info',
    });
  };

  const editorPane = (
    <div className="flex h-full min-h-[420px] flex-col bg-surface">
      <textarea
        ref={textareaRef}
        aria-label="Markdown editor"
        value={source}
        onChange={(e) => setSource(e.target.value)}
        spellCheck={false}
        placeholder="Write Markdown here... Use ::diagram[id] to embed architecture diagrams."
        className="h-full min-h-[420px] w-full flex-1 resize-none bg-transparent p-5 font-mono text-[13.5px] leading-6 text-fg placeholder:text-fg-subtle focus:outline-none"
      />
    </div>
  );

  const previewPane = (
    <div className="flex h-full min-h-[420px] bg-canvas">
      <article className="min-w-0 flex-1 overflow-auto p-6">
        {source.trim().length === 0 ? (
          <EmptyState
            meta="Markdown"
            title="Empty Markdown document"
            description="Start typing in the editor or load the starter documentation template."
            primaryAction={{
              label: 'Load starter guide',
              onClick: () => setSource(STARTER_MARKDOWN),
            }}
          />
        ) : (
          <div className="mx-auto max-w-3xl rounded-[20px] bg-surface p-7 shadow-[var(--shadow-card)]">
            {segments.map((seg, idx) => {
              if (seg.type === 'html') {
                return (
                  <div
                    key={`html-${idx}`}
                    className="pw-prose"
                    dangerouslySetInnerHTML={{ __html: seg.html }}
                  />
                );
              }
              const artifact = diagramMap.get(seg.artifactId);
              return (
                <Card
                  key={`diag-${seg.artifactId}-${idx}`}
                  padding="sm"
                  className="my-5 bg-subtle shadow-none ring-1 ring-border"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Network className="size-4 text-select-text" />
                      <span className="text-[13px] font-semibold text-fg">
                        {artifact?.title ?? seg.artifactId}
                      </span>
                    </div>
                    <Badge tone={artifact ? 'success' : 'warning'} size="sm">
                      {artifact ? (artifact.summary ?? 'Live diagram') : 'Not published yet'}
                    </Badge>
                  </div>
                  {artifact?.previewSvg ? (
                    <div
                      className="overflow-auto rounded-xl bg-surface p-2 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
                      dangerouslySetInnerHTML={{ __html: sanitizeSvg(artifact.previewSvg) }}
                    />
                  ) : (
                    <p className="m-0 text-[12px] text-fg-muted">
                      No published diagram artifact found for <code>{seg.artifactId}</code>. Open the{' '}
                      <strong>Diagram Canvas</strong> plugin and click <strong>Publish</strong> to render it here.
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </article>

      {/* Auto-generated Table of Contents */}
      {headings.length > 0 && (
        <aside
          aria-label="Table of contents"
          className="hidden w-56 shrink-0 overflow-auto border-l border-border bg-surface p-4 xl:block"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            On this page
          </div>
          <nav className="mt-2.5 flex flex-col gap-1">
            {headings.map((h, i) => (
              <a
                key={`${h.slug}-${i}`}
                href={`#${h.slug}`}
                style={{ paddingLeft: `${(h.level - 1) * 10}px` }}
                className="truncate rounded-lg py-1 text-[12.5px] text-fg-muted transition-colors hover:text-fg"
              >
                {h.text}
              </a>
            ))}
          </nav>
        </aside>
      )}
    </div>
  );

  return (
    <PageShell fullHeight>
      <PageHeader
        bordered
        title="Markdown Visualizer"
        subtitle="TechDocs-inspired GFM renderer with decoupled architecture diagram embeds"
        badge={
          <Badge tone="neutral">
            {stats.words} words · {stats.readingMinutes} min read
          </Badge>
        }
        actions={
          <>
            <Tabs
              variant="pill"
              size="sm"
              label="Editor view mode"
              value={mode}
              onValueChange={(v) => setMode(v as ViewMode)}
              items={[
                { value: 'split', label: 'Split' },
                { value: 'editor', label: 'Editor' },
                { value: 'preview', label: 'Preview' },
              ]}
            />
            <CopyButton value={fullHtml} label="Copy HTML" size="sm" variant="secondary" />
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<Download className="size-4" />}
              onClick={() => {
                downloadText('document.md', source, 'text/markdown');
                notifications.post({ message: 'Downloaded document.md', severity: 'info' });
              }}
            >
              .md
            </Button>
          </>
        }
      />

      <Toolbar>
        <Button variant="ghost" size="xs" leadingIcon={<Heading2 className="size-3.5" />} onClick={() => insertSnippet('\n## Section Title\n')}>
          Heading
        </Button>
        <Button variant="ghost" size="xs" leadingIcon={<Bold className="size-3.5" />} onClick={() => insertSnippet('**bold**')}>
          Bold
        </Button>
        <Button variant="ghost" size="xs" leadingIcon={<Italic className="size-3.5" />} onClick={() => insertSnippet('*italic*')}>
          Italic
        </Button>
        <Button variant="ghost" size="xs" leadingIcon={<Code2 className="size-3.5" />} onClick={() => insertSnippet('\n```ts\nconst ok = true;\n```\n')}>
          Code
        </Button>
        <Button variant="ghost" size="xs" leadingIcon={<Quote className="size-3.5" />} onClick={() => insertSnippet('\n> Note: ...\n')}>
          Quote
        </Button>
        <Button variant="ghost" size="xs" leadingIcon={<CheckSquare className="size-3.5" />} onClick={() => insertSnippet('\n- [ ] Task item\n')}>
          Checklist
        </Button>
        <Button
          variant="ghost"
          size="xs"
          leadingIcon={<Table2 className="size-3.5" />}
          onClick={() => insertSnippet('\n| Column A | Column B |\n| :--- | :--- |\n| Value 1 | Value 2 |\n')}
        >
          Table
        </Button>

        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="xs"
            leadingIcon={<Network className="size-3.5" />}
            onClick={insertLatestDiagram}
          >
            Embed Diagram ({diagrams.length})
          </Button>
          <Button
            variant="ghost"
            size="xs"
            leadingIcon={<RotateCcw className="size-3.5" />}
            onClick={() => {
              setSource(STARTER_MARKDOWN);
              notifications.post({ message: 'Restored starter Markdown guide', severity: 'info' });
            }}
          >
            Sample
          </Button>
        </div>
      </Toolbar>

      {mode === 'split' && <SplitPane left={editorPane} right={previewPane} />}
      {mode === 'editor' && <div className="min-h-0 flex-1 overflow-auto">{editorPane}</div>}
      {mode === 'preview' && <div className="min-h-0 flex-1 overflow-auto">{previewPane}</div>}
    </PageShell>
  );
}
