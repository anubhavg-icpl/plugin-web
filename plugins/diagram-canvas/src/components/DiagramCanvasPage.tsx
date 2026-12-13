import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type ReactFlowInstance,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import '../styles/flow.css';
import {
  Cloud,
  Database,
  Download,
  FileCode2,
  Globe,
  Layers,
  Redo2,
  RotateCcw,
  Server,
  Share2,
  Trash2,
  Undo2,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  artifactCatalogApiRef,
  notificationApiRef,
  storageApiRef,
  useApi,
} from '@plugin-web/frontend-plugin-api';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  IconButton,
  Input,
  PageHeader,
  PageShell,
  Toolbar,
} from '@plugin-web/ui-kit';
import {
  DEFAULT_DIAGRAM,
  NODE_KIND_META,
  autoLayout,
  renderDiagramToSvg,
  type ArchNode,
  type ArchNodeKind,
  type DiagramDocument,
} from '../model';
import { ArchNodeComponent } from './ArchNode';

const STORAGE_KEY = 'active-diagram';

const PALETTE: Array<{ kind: ArchNodeKind; icon: typeof Server }> = [
  { kind: 'webapp', icon: Globe },
  { kind: 'service', icon: Server },
  { kind: 'database', icon: Database },
  { kind: 'queue', icon: Layers },
  { kind: 'cache', icon: Zap },
  { kind: 'cloud', icon: Cloud },
];

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DiagramCanvasPage() {
  const storage = useApi(storageApiRef);
  const catalog = useApi(artifactCatalogApiRef);
  const notifications = useApi(notificationApiRef);

  const [docId, setDocId] = useState(DEFAULT_DIAGRAM.id);
  const [title, setTitle] = useState(DEFAULT_DIAGRAM.title);
  const [nodes, setNodes, onNodesChange] = useNodesState<ArchNode>(DEFAULT_DIAGRAM.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(DEFAULT_DIAGRAM.edges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [past, setPast] = useState<Array<{ nodes: ArchNode[]; edges: Edge[] }>>([]);
  const [future, setFuture] = useState<Array<{ nodes: ArchNode[]; edges: Edge[] }>>([]);
  const hydratedRef = useRef(false);
  const flowRef = useRef<ReactFlowInstance<ArchNode, Edge> | null>(null);

  const nodeTypes = useMemo(() => ({ arch: ArchNodeComponent }), []);

  // Load persisted diagram on mount and ensure default artifact is published in catalog.
  useEffect(() => {
    let active = true;
    const bucket = storage.forBucket('diagram-canvas');
    void bucket.get<DiagramDocument>(STORAGE_KEY).then((saved) => {
      if (!active) return;
      const doc = saved && Array.isArray(saved.nodes) ? saved : DEFAULT_DIAGRAM;
      setDocId(doc.id);
      setTitle(doc.title);
      setNodes(doc.nodes);
      setEdges(doc.edges);
      hydratedRef.current = true;
      void catalog.save({
        id: doc.id,
        kind: 'diagram',
        title: doc.title,
        summary: `${doc.nodes.length} nodes · ${doc.edges.length} connections`,
        previewSvg: renderDiagramToSvg(doc),
        data: doc,
      });
    });
    return () => {
      active = false;
    };
  }, [storage, catalog]);

  // Persist changes back to client-side storage.
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => {
      const doc: DiagramDocument = { id: docId, title, nodes, edges };
      void storage.forBucket('diagram-canvas').set(STORAGE_KEY, doc);
    }, 250);
    return () => clearTimeout(timer);
  }, [docId, title, nodes, edges, storage]);

  const pushHistory = useCallback(() => {
    setPast((p) => [...p.slice(-24), { nodes, edges }]);
    setFuture([]);
  }, [nodes, edges]);

  const onConnect = useCallback(
    (connection: Connection) => {
      pushHistory();
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: true,
            label: 'calls',
          },
          eds,
        ),
      );
    },
    [pushHistory],
  );

  const addNode = (kind: ArchNodeKind) => {
    pushHistory();
    const meta = NODE_KIND_META[kind];
    const id = `${kind}-${Date.now().toString(36)}`;
    // Drop new nodes at the current viewport center (with a small cascade so
    // consecutive adds don't stack), not at a fixed corner position.
    const center = flowRef.current?.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    const jitter = (nodes.length % 5) * 26;
    const position = center
      ? { x: center.x - 102 + jitter, y: center.y - 48 + jitter }
      : { x: 140 + jitter, y: 120 + jitter };
    const newNode: ArchNode = {
      id,
      type: 'arch',
      position,
      data: {
        label: `New ${meta.label}`,
        subtitle: 'Configure in inspector',
        kind,
      },
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  };

  // Re-rank every node left-to-right along its edges and animate the canvas
  // to fit the rearranged diagram. Undoable like any structural edit.
  const tidyLayout = () => {
    if (nodes.length === 0) return;
    pushHistory();
    setNodes(autoLayout(nodes, edges));
    setTimeout(() => flowRef.current?.fitView({ padding: 0.15, duration: 400 }), 60);
    notifications.post({ message: 'Diagram re-ranked along its edges', severity: 'info' });
  };

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );

  const updateSelectedNode = (patch: Partial<ArchNode['data']>) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    pushHistory();
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) => prev.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
  };

  const undo = () => {
    const previous = past[past.length - 1];
    if (!previous) return;
    setFuture((f) => [{ nodes, edges }, ...f]);
    setPast((p) => p.slice(0, -1));
    setNodes(previous.nodes);
    setEdges(previous.edges);
  };

  const redo = () => {
    const next = future[0];
    if (!next) return;
    setPast((p) => [...p, { nodes, edges }]);
    setFuture((f) => f.slice(1));
    setNodes(next.nodes);
    setEdges(next.edges);
  };

  const publishToCatalog = async () => {
    const doc: DiagramDocument = { id: docId, title, nodes, edges };
    await catalog.save({
      id: doc.id,
      kind: 'diagram',
      title: doc.title,
      summary: `${doc.nodes.length} nodes · ${doc.edges.length} connections`,
      previewSvg: renderDiagramToSvg(doc),
      data: doc,
    });
    notifications.post({
      title: 'Published to Artifact Catalog',
      message: `Embed anywhere in Markdown with ::diagram[${doc.id}]`,
      severity: 'success',
    });
  };

  const exportSvg = () => {
    const svg = renderDiagramToSvg({ id: docId, title, nodes, edges });
    downloadBlob(`${docId}.svg`, svg, 'image/svg+xml');
    notifications.post({ message: `Exported ${docId}.svg`, severity: 'info' });
  };

  const exportJson = () => {
    const json = JSON.stringify({ id: docId, title, nodes, edges }, null, 2);
    downloadBlob(`${docId}.json`, json, 'application/json');
    notifications.post({ message: `Exported ${docId}.json`, severity: 'info' });
  };

  const resetDiagram = () => {
    pushHistory();
    setDocId(DEFAULT_DIAGRAM.id);
    setTitle(DEFAULT_DIAGRAM.title);
    setNodes(DEFAULT_DIAGRAM.nodes);
    setEdges(DEFAULT_DIAGRAM.edges);
    setSelectedNodeId(null);
    notifications.post({ message: 'Reset to default architecture diagram', severity: 'info' });
  };

  return (
    <PageShell fullHeight>
      <PageHeader
        bordered
        title="Diagram Canvas"
        subtitle="Archify-inspired interactive architecture studio"
        badge={
          <Badge tone="accent">
            {nodes.length} nodes · {edges.length} edges
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<FileCode2 className="size-4" />}
              onClick={exportSvg}
            >
              SVG
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<Download className="size-4" />}
              onClick={exportJson}
            >
              JSON
            </Button>
            <Button
              variant="primary"
              size="sm"
              leadingIcon={<Share2 className="size-4" />}
              onClick={() => void publishToCatalog()}
            >
              Publish
            </Button>
          </>
        }
      />

      <Toolbar>
        <span className="mr-1 text-[12px] font-medium text-fg-muted">Add node:</span>
        {PALETTE.map(({ kind, icon: Icon }) => (
          <Button
            key={kind}
            variant="outline"
            size="xs"
            leadingIcon={<Icon className="size-3.5" />}
            onClick={() => addNode(kind)}
          >
            {NODE_KIND_META[kind].label}
          </Button>
        ))}

        <div className="ml-auto flex items-center gap-1.5">
          <Button
            variant="outline"
            size="xs"
            leadingIcon={<Wand2 className="size-3.5" />}
            onClick={tidyLayout}
          >
            Tidy
          </Button>
          <IconButton aria-label="Undo" variant="ghost" size="sm" disabled={past.length === 0} onClick={undo}>
            <Undo2 className="size-4" />
          </IconButton>
          <IconButton aria-label="Redo" variant="ghost" size="sm" disabled={future.length === 0} onClick={redo}>
            <Redo2 className="size-4" />
          </IconButton>
          <IconButton aria-label="Reset diagram" variant="ghost" size="sm" onClick={resetDiagram}>
            <RotateCcw className="size-4" />
          </IconButton>
        </div>
      </Toolbar>

      <div className="relative flex min-h-0 flex-1">
        <div className="h-full min-h-[420px] flex-1 bg-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onInit={(instance) => {
              flowRef.current = instance;
            }}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            fitView
            snapToGrid
            snapGrid={[16, 16]}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
            <Controls />
            <MiniMap pannable zoomable />
          </ReactFlow>
        </div>

        {/* Right Inspector Sidebar */}
        <aside
          aria-label="Diagram Inspector"
          className="hidden w-72 shrink-0 flex-col gap-4 overflow-auto border-l border-border bg-surface p-4 lg:flex"
        >
          <div>
            <h2 className="text-[13px] font-semibold text-fg">Diagram Details</h2>
            <div className="mt-2.5 flex flex-col gap-2.5">
              <Input
                label="Title"
                size="sm"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                label="Artifact ID"
                size="sm"
                value={docId}
                onChange={(e) => setDocId(e.target.value.replace(/[^a-z0-9-_]/gi, '-'))}
              />
              <div className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2">
                <code className="truncate text-[11px] text-fg-muted">{`::diagram[${docId}]`}</code>
                <CopyButton value={`::diagram[${docId}]`} size="sm" />
              </div>
            </div>
          </div>

          <hr className="border-border" />

          {selectedNode ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-fg">Selected Node</h2>
                <IconButton aria-label="Delete node" variant="ghost" size="xs" onClick={deleteSelectedNode}>
                  <Trash2 className="size-3.5 text-danger-text" />
                </IconButton>
              </div>
              <Input
                label="Label"
                size="sm"
                value={selectedNode.data.label}
                onChange={(e) => updateSelectedNode({ label: e.target.value })}
              />
              <Input
                label="Subtitle"
                size="sm"
                value={selectedNode.data.subtitle ?? ''}
                onChange={(e) => updateSelectedNode({ subtitle: e.target.value })}
              />
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-fg-muted">Kind</label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(NODE_KIND_META) as ArchNodeKind[]).map((k) => (
                    <Button
                      key={k}
                      size="xs"
                      variant={selectedNode.data.kind === k ? 'primary' : 'outline'}
                      onClick={() => updateSelectedNode({ kind: k })}
                    >
                      {NODE_KIND_META[k].label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <Card padding="sm" className="bg-subtle shadow-none">
              <p className="text-[12px] leading-5 text-fg-muted">
                Click any architecture block to edit its label, role, or kind. Drag between node handles to connect components.
              </p>
            </Card>
          )}
        </aside>
      </div>
    </PageShell>
  );
}
