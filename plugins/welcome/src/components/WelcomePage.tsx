import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Boxes, Cpu, Layers, Puzzle } from 'lucide-react';
import {
  appTreeApiRef,
  artifactCatalogApiRef,
  useApi,
  type ArtifactRecord,
} from '@plugin-web/frontend-plugin-api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  PageShell,
} from '@plugin-web/ui-kit';

export function WelcomePage() {
  const { plugins, tree, routePaths, apiIds } = useApi(appTreeApiRef);
  const catalog = useApi(artifactCatalogApiRef);
  const navigate = useNavigate();
  const [artifacts, setArtifacts] = useState<ArtifactRecord[]>([]);

  useEffect(() => {
    let active = true;
    const load = () => {
      void catalog.list().then((items) => {
        if (active) setArtifacts(items);
      });
    };
    load();
    const unsub = catalog.subscribe(load);
    return () => {
      active = false;
      unsub();
    };
  }, [catalog]);

  const extensionCount = Math.max(0, tree.nodes.size - 1);

  return (
    <PageShell>
      <PageHeader
        title="PluginWeb Workspace"
        subtitle="Web-only microkernel platform inspired by Backstage's New Frontend System."
        badge={
          <Badge tone="success" dot>
            {plugins.length} plugins active
          </Badge>
        }
      />

      {tree.errors.length > 0 && (
        <AlertBanner
          variant="warning"
          title={`${tree.errors.length} extension error(s) isolated`}
        >
          Open the Platform Inspector plugin to inspect failing extensions without affecting sibling plugins.
        </AlertBanner>
      )}

      {/* Platform metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-[12px] font-medium uppercase tracking-wide">Plugins</span>
            <Puzzle className="size-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-fg">{plugins.length}</div>
          <p className="mt-1 text-[12px] text-fg-muted">Plug-and-play workspace modules</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-[12px] font-medium uppercase tracking-wide">Extensions</span>
            <Layers className="size-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-fg">{extensionCount}</div>
          <p className="mt-1 text-[12px] text-fg-muted">Attached to extension tree</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-[12px] font-medium uppercase tracking-wide">Utility APIs</span>
            <Cpu className="size-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-fg">{apiIds.length}</div>
          <p className="mt-1 text-[12px] text-fg-muted">Typed ApiRef DI contracts</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-[12px] font-medium uppercase tracking-wide">Shared Artifacts</span>
            <Boxes className="size-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-fg">{artifacts.length}</div>
          <p className="mt-1 text-[12px] text-fg-muted">Cross-plugin diagrams & assets</p>
        </Card>
      </div>

      {/* Live discovered plugins */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-fg">Installed Plugins</h2>
          <span className="text-[12px] text-fg-muted">Discovered from the live Extension Tree</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plugins.map((plugin) => {
            const pluginRoute = routePaths.find((r) => r.pluginId === plugin.id);
            return (
              <Card key={plugin.id} className="flex flex-col justify-between gap-4">
                <CardHeader
                  title={plugin.id}
                  description={`${plugin.extensions.length} extension${plugin.extensions.length === 1 ? '' : 's'} registered`}
                  action={<Badge tone="neutral">{pluginRoute?.path ?? 'service'}</Badge>}
                />
                <div className="flex flex-wrap gap-1.5">
                  {plugin.extensions.map((ext) => (
                    <Badge key={ext.id} size="sm" variant="outline">
                      {ext.id}
                    </Badge>
                  ))}
                </div>
                {pluginRoute && pluginRoute.path !== '/' && (
                  <div className="flex justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      trailingIcon={<ArrowRight className="size-4" />}
                      onClick={() => navigate(pluginRoute.path)}
                    >
                      Open {pluginRoute.title}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {/* Harness-first authoring callout */}
      <Card>
        <CardHeader
          title="Harness-first plugin development"
          description="Every plugin is built and tested in isolation before plugging into the host shell."
        />
        <div className="mt-4 grid grid-cols-1 gap-3 text-[13px] text-fg-muted md:grid-cols-3">
          <div className="rounded-xl bg-subtle p-3">
            <div className="font-medium text-fg">1. Scaffold</div>
            <code className="mt-1 block text-[12px]">bun run create-plugin -- my-tool</code>
          </div>
          <div className="rounded-xl bg-subtle p-3">
            <div className="font-medium text-fg">2. Develop in Harness</div>
            <code className="mt-1 block text-[12px]">bun run harness -- my-tool</code>
          </div>
          <div className="rounded-xl bg-subtle p-3">
            <div className="font-medium text-fg">3. Plug &amp; Play</div>
            <code className="mt-1 block text-[12px]">Add 1 line to packages/app/src/plugins.ts</code>
          </div>
        </div>
      </Card>
    </PageShell>
  );
}
