import { useEffect, useMemo, useState } from 'react';
import { Cpu, GitBranch, Layers, PlugZap, Puzzle, Route as RouteIcon, Settings2, Trash2 } from 'lucide-react';
import {
  appTreeApiRef,
  configApiRef,
  notificationApiRef,
  runtimePluginApiRef,
  storageApiRef,
  useApi,
  type AppTreeNodeInfo,
  type RuntimePluginEntry,
} from '@plugin-web/frontend-plugin-api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardHeader,
  CopyButton,
  IconButton,
  Input,
  PageHeader,
  PageShell,
  Tabs,
  Textarea,
  TreeView,
  type TreeNode,
} from '@plugin-web/ui-kit';

const STARTER_RUNTIME_PLUGIN = `const { React, sdk, ui } = globalThis.__PLUGIN_WEB_RUNTIME__;
const routeRef = sdk.createRouteRef({ id: 'scratchpad.main' });

function ScratchpadPage() {
  const storage = sdk.useApi(sdk.storageApiRef);
  const notifs = sdk.useApi(sdk.notificationApiRef);
  const [text, setText] = React.useState('');

  React.useEffect(() => {
    storage.forBucket('scratchpad').get('note').then((v) => {
      if (typeof v === 'string') setText(v);
    });
  }, [storage]);

  return React.createElement(
    ui.PageShell,
    null,
    React.createElement(ui.PageHeader, {
      title: 'Scratchpad (Runtime ESM Plugin)',
      subtitle: 'Hot-loaded in the browser with zero rebuild and zero backend!',
      actions: React.createElement(
        ui.Button,
        {
          size: 'sm',
          onClick: async () => {
            await storage.forBucket('scratchpad').set('note', text);
            notifs.post({ message: 'Scratchpad saved to browser storage', severity: 'success' });
          },
        },
        'Save Note',
      ),
    }),
    React.createElement(
      ui.Card,
      null,
      React.createElement(ui.Textarea, {
        label: 'Quick Notes',
        rows: 8,
        value: text,
        onChange: (e) => setText(e.target.value),
        placeholder: 'Write notes persisted in StorageApi...',
      }),
    ),
  );
}

export default sdk.createFrontendPlugin({
  id: 'scratchpad',
  extensions: [
    sdk.PageBlueprint.make({
      name: 'main',
      params: {
        defaultPath: '/scratchpad',
        defaultTitle: 'Scratchpad',
        routeRef,
        element: React.createElement(ScratchpadPage),
      },
    }),
    sdk.NavItemBlueprint.make({
      name: 'nav',
      params: { routeRef, title: 'Scratchpad', order: 60 },
    }),
  ],
});
`;

function toTreeNodes(node: AppTreeNodeInfo): TreeNode {
  const inputFolders: TreeNode[] = Array.from(node.attachments.entries()).map(([input, children]) => ({
    id: `${node.id}::input::${input}`,
    label: input,
    badge: String(children.length),
    badgeTone: 'select',
    children: children.map(toTreeNodes),
  }));

  return {
    id: node.id,
    label: node.id,
    icon: node.id === 'app/root' ? <Layers className="size-4 text-select-text" /> : <Puzzle className="size-4 text-fg-muted" />,
    badge: node.error ? 'error' : node.spec.pluginId,
    badgeTone: node.error ? 'danger' : 'neutral',
    children: inputFolders.length > 0 ? inputFolders : undefined,
  };
}

export function PlatformInspectorPage() {
  const { tree, plugins, routePaths, apiIds } = useApi(appTreeApiRef);
  const config = useApi(configApiRef);
  const storage = useApi(storageApiRef);
  const notifications = useApi(notificationApiRef);
  const runtimePlugins = useApi(runtimePluginApiRef);

  const [selectedId, setSelectedId] = useState<string | null>(tree.root.id);
  const [disabledPlugins, setDisabledPlugins] = useState<string[]>([]);
  const [runtimeEntries, setRuntimeEntries] = useState<RuntimePluginEntry[]>([]);
  const [pluginUrl, setPluginUrl] = useState('');
  const [pluginCode, setPluginCode] = useState(STARTER_RUNTIME_PLUGIN);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    let active = true;
    const refreshRuntime = () => {
      void runtimePlugins.list().then((list) => {
        if (active) setRuntimeEntries(list);
      });
    };
    refreshRuntime();
    const unsub = runtimePlugins.subscribe(refreshRuntime);
    return () => {
      active = false;
      unsub();
    };
  }, [runtimePlugins]);

  useEffect(() => {
    let active = true;
    void storage
      .forBucket('app-settings')
      .get<string[]>('disabledPlugins')
      .then((list) => {
        if (active && Array.isArray(list)) setDisabledPlugins(list);
      });
    return () => {
      active = false;
    };
  }, [storage]);

  const treeItems = useMemo(() => [toTreeNodes(tree.root)], [tree]);
  const defaultExpanded = useMemo(
    () => [
      tree.root.id,
      ...Array.from(tree.root.attachments.keys(), (input) => `${tree.root.id}::input::${input}`),
    ],
    [tree],
  );

  const selectedNode = selectedId ? tree.find(selectedId) : undefined;
  const serializedTree = useMemo(() => tree.root.toString(), [tree]);
  const serializedConfig = useMemo(() => JSON.stringify(config.toJSON(), null, 2), [config]);

  const togglePlugin = async (pluginId: string) => {
    if (pluginId === 'platform-inspector') {
      notifications.post({
        message: 'Platform Inspector cannot disable itself.',
        severity: 'warning',
      });
      return;
    }
    const next = disabledPlugins.includes(pluginId)
      ? disabledPlugins.filter((id) => id !== pluginId)
      : [...disabledPlugins, pluginId];
    setDisabledPlugins(next);
    await storage.forBucket('app-settings').set('disabledPlugins', next);
    notifications.post({
      title: 'Plugin preference saved',
      message: `${pluginId} will be ${next.includes(pluginId) ? 'disabled' : 'enabled'} after reload.`,
      severity: 'info',
      action: { label: 'Reload now', onClick: () => window.location.reload() },
    });
  };

  const installFromCode = async () => {
    setInstalling(true);
    setRuntimeError(null);
    try {
      const entry = await runtimePlugins.installFromCode(pluginCode);
      notifications.post({
        title: 'Runtime plugin activated',
        message: `Loaded "${entry.id}" directly in browser — check the sidebar!`,
        severity: 'success',
      });
    } catch (err) {
      setRuntimeError(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  };

  const installFromUrl = async () => {
    setInstalling(true);
    setRuntimeError(null);
    try {
      const entry = await runtimePlugins.installFromUrl(pluginUrl);
      setPluginUrl('');
      notifications.post({
        title: 'Remote ESM plugin activated',
        message: `Loaded "${entry.id}" from URL.`,
        severity: 'success',
      });
    } catch (err) {
      setRuntimeError(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Platform Inspector"
        subtitle="Introspect the live Extension Tree, DI ApiRefs, bound RouteRefs, and runtime configuration."
        badge={
          <Badge tone={tree.errors.length === 0 ? 'success' : 'danger'} dot>
            {tree.errors.length === 0 ? 'Tree healthy' : `${tree.errors.length} error(s)`}
          </Badge>
        }
        actions={<CopyButton value={serializedTree} label="Copy Tree" variant="secondary" size="sm" />}
      />

      {tree.errors.length > 0 && (
        <AlertBanner variant="danger" title="Extension factory errors detected">
          {tree.errors.map((e) => `${e.nodeId}: ${e.error.message}`).join(' · ')}
        </AlertBanner>
      )}

      <Tabs
        defaultValue="tree"
        label="Inspector sections"
        items={[
          {
            value: 'tree',
            label: 'Extension Tree',
            icon: <GitBranch className="size-4" />,
            count: Math.max(0, tree.nodes.size - 1),
            content: (
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader
                    title="Resolved AppTree"
                    description="Every plugin extension attached to its declared host extension point."
                  />
                  <div className="mt-4">
                    <TreeView
                      aria-label="Extension Tree"
                      items={treeItems}
                      defaultExpanded={defaultExpanded}
                      value={selectedId}
                      onValueChange={(id) => setSelectedId(id)}
                      guides
                    />
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title="Node Inspector"
                    description={selectedNode ? selectedNode.id : 'Select a node in the tree'}
                  />
                  {selectedNode ? (
                    <dl className="mt-4 space-y-2.5 text-[13px]">
                      <div className="flex justify-between gap-2">
                        <dt className="text-fg-muted">Plugin</dt>
                        <dd className="font-mono text-fg">{selectedNode.spec.pluginId}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-fg-muted">Attach To</dt>
                        <dd className="font-mono text-fg">
                          {selectedNode.spec.attachTo.id
                            ? `${selectedNode.spec.attachTo.id} → ${selectedNode.spec.attachTo.input}`
                            : 'root'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-fg-muted">Status</dt>
                        <dd>
                          <Badge tone={selectedNode.error ? 'danger' : 'success'} size="sm">
                            {selectedNode.error ? 'Error' : 'Mounted'}
                          </Badge>
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-4 text-[13px] text-fg-muted">
                      Click any extension node to view its plugin owner and attachment point.
                    </p>
                  )}
                </Card>
              </div>
            ),
          },
          {
            value: 'apis',
            label: 'Utility APIs',
            icon: <Cpu className="size-4" />,
            count: apiIds.length,
            content: (
              <Card className="mt-4">
                <CardHeader
                  title="Registered ApiRefs"
                  description="Typed contracts available to all plugins via useApi(ref)."
                />
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {apiIds.map((id) => (
                    <div
                      key={id}
                      className="flex items-center justify-between rounded-xl bg-subtle px-3.5 py-2.5 text-[13px]"
                    >
                      <code className="font-mono text-fg">{id}</code>
                      <Badge tone="success" size="sm">
                        Bound
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            ),
          },
          {
            value: 'routes',
            label: 'Routes',
            icon: <RouteIcon className="size-4" />,
            count: routePaths.length,
            content: (
              <Card className="mt-4">
                <CardHeader
                  title="Mounted Page Routes"
                  description="Collected dynamically from PageBlueprint extensions."
                />
                <div className="mt-4 flex flex-col gap-2">
                  {routePaths.map((r) => (
                    <div
                      key={r.extensionId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle px-3.5 py-2.5 text-[13px]"
                    >
                      <div className="flex items-center gap-2.5">
                        <code className="rounded bg-surface px-2 py-0.5 font-mono text-[12px] text-select-text">
                          {r.path}
                        </code>
                        <span className="font-medium text-fg">{r.title}</span>
                      </div>
                      <span className="font-mono text-[12px] text-fg-muted">{r.extensionId}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ),
          },
          {
            value: 'runtime',
            label: 'Runtime ESM',
            icon: <PlugZap className="size-4" />,
            count: runtimeEntries.length,
            content: (
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="flex flex-col gap-4">
                  <CardHeader
                    title="Hot-Load Browser ESM Plugin"
                    description="Load an external ES module URL or paste inline ESM plugin code — zero rebuild required."
                  />
                  {runtimeError && (
                    <AlertBanner variant="danger" title="Plugin load failed">
                      {runtimeError}
                    </AlertBanner>
                  )}
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <Input
                        label="ES Module URL (HTTPS / relative)"
                        size="sm"
                        placeholder="https://example.com/my-plugin.js"
                        value={pluginUrl}
                        onChange={(e) => setPluginUrl(e.target.value)}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={installing}
                      disabled={!pluginUrl.trim()}
                      onClick={() => void installFromUrl()}
                    >
                      Load URL
                    </Button>
                  </div>
                  <Textarea
                    label="Inline ES Module Plugin Code"
                    rows={12}
                    value={pluginCode}
                    onChange={(e) => setPluginCode(e.target.value)}
                    className="font-mono text-[12px]"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPluginCode(STARTER_RUNTIME_PLUGIN)}
                    >
                      Reset Template
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={installing}
                      onClick={() => void installFromCode()}
                    >
                      Install &amp; Activate
                    </Button>
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title="Installed Runtime Plugins"
                    description="Persisted in browser StorageApi and restored automatically on startup."
                  />
                  <div className="mt-4 flex flex-col gap-2">
                    {runtimeEntries.length === 0 ? (
                      <p className="text-[13px] text-fg-muted">
                        No runtime ESM plugins installed yet. Click <strong>Install &amp; Activate</strong> on the left to test live hot-loading!
                      </p>
                    ) : (
                      runtimeEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-subtle px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] font-semibold text-fg">{entry.id}</span>
                              <Badge size="sm" tone={entry.error ? 'danger' : entry.enabled ? 'success' : 'neutral'}>
                                {entry.error ? 'Error' : entry.enabled ? 'Active' : 'Disabled'}
                              </Badge>
                            </div>
                            <div className="truncate text-[11.5px] text-fg-muted">
                              {entry.error ?? `Source: ${entry.sourceType}`}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => void runtimePlugins.toggle(entry.id)}
                            >
                              {entry.enabled ? 'Disable' : 'Enable'}
                            </Button>
                            <IconButton
                              aria-label={`Uninstall ${entry.id}`}
                              size="xs"
                              variant="ghost"
                              onClick={() => void runtimePlugins.uninstall(entry.id)}
                            >
                              <Trash2 className="size-3.5 text-danger-text" />
                            </IconButton>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>
            ),
          },
          {
            value: 'config',
            label: 'Plugins & Config',
            icon: <Settings2 className="size-4" />,
            count: plugins.length,
            content: (
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Runtime Plugin Preferences"
                    description="Enable or disable plugins via browser StorageApi (takes effect on reload)."
                  />
                  <div className="mt-4 flex flex-col gap-2">
                    {plugins.map((p) => {
                      const isDisabled = disabledPlugins.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-subtle px-3.5 py-2.5"
                        >
                          <div>
                            <div className="text-[13px] font-semibold text-fg">{p.id}</div>
                            <div className="text-[12px] text-fg-muted">
                              {p.extensions.length} extension(s)
                            </div>
                          </div>
                          <Button
                            size="xs"
                            variant={isDisabled ? 'primary' : 'outline'}
                            disabled={p.id === 'platform-inspector'}
                            onClick={() => void togglePlugin(p.id)}
                          >
                            {p.id === 'platform-inspector'
                              ? 'Pinned'
                              : isDisabled
                                ? 'Enable'
                                : 'Disable'}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title="Active app-config"
                    description="Read-only configuration resolved by ConfigReader."
                    action={<CopyButton value={serializedConfig} size="sm" />}
                  />
                  <pre className="mt-4 max-h-72 overflow-auto rounded-xl bg-subtle p-3.5 font-mono text-[12px] leading-5 text-fg">
                    {serializedConfig}
                  </pre>
                </Card>
              </div>
            ),
          },
        ]}
      />
    </PageShell>
  );
}
