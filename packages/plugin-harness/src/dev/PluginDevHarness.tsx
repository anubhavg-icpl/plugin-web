import { useEffect, useMemo, useState } from 'react';
import { MemoryRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import {
  ApiContext,
  RouteResolverContext,
  notificationApiRef,
  themeApiRef,
  type FrontendPlugin,
} from '@plugin-web/frontend-plugin-api';
import {
  createApp,
  DefaultNotificationApi,
  PluginErrorBoundary,
  type NotificationEntry,
  type PluginWebApp,
  type RouteBindings,
} from '@plugin-web/frontend-app-api';

export interface PluginDevHarnessProps {
  plugins: readonly FrontendPlugin[];
  config?: Record<string, unknown>;
  routeBindings?: RouteBindings;
  initialPath?: string;
}

type ViewportMode = 'desktop' | 'tablet' | 'mobile';
type InspectorTab = 'tree' | 'apis' | 'routes' | 'alerts';

function HarnessShell({ app }: { app: PluginWebApp }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [tab, setTab] = useState<InspectorTab>('tree');
  const [alerts, setAlerts] = useState<NotificationEntry[]>([]);
  const themeApi = app.apis.get(themeApiRef);
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => themeApi?.resolved() ?? 'light');

  useEffect(() => {
    const notif = app.apis.get(notificationApiRef);
    if (notif instanceof DefaultNotificationApi) {
      return notif.subscribe((entry) => setAlerts((prev) => [entry, ...prev].slice(0, 50)));
    }
    return undefined;
  }, [app]);

  useEffect(() => {
    if (!themeApi) return undefined;
    return themeApi.subscribe(() => setThemeMode(themeApi.resolved()));
  }, [themeApi]);

  const toggleTheme = () => {
    themeApi?.setMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const widthMap: Record<ViewportMode, string> = {
    desktop: '100%',
    tablet: '768px',
    mobile: '390px',
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: themeMode === 'dark' ? '#09090b' : '#f4f4f5',
        color: themeMode === 'dark' ? '#fafafa' : '#18181b',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Top Dev Harness Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.625rem 1rem',
          borderBottom: `1px solid ${themeMode === 'dark' ? '#27272a' : '#e4e4e7'}`,
          background: themeMode === 'dark' ? '#18181b' : '#ffffff',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontWeight: 700,
            fontSize: '0.85rem',
            letterSpacing: '0.02em',
            padding: '0.2rem 0.6rem',
            borderRadius: '999px',
            background: themeMode === 'dark' ? '#27272a' : '#f4f4f5',
          }}
        >
          Plugin Harness
        </span>

        <nav style={{ display: 'flex', gap: '0.35rem', flex: 1, flexWrap: 'wrap' }}>
          {app.routes.map((r) => {
            const active = location.pathname === r.path;
            return (
              <button
                key={r.extensionId}
                type="button"
                onClick={() => navigate(r.path)}
                style={{
                  padding: '0.35rem 0.75rem',
                  borderRadius: '999px',
                  border: '1px solid transparent',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  background: active
                    ? themeMode === 'dark'
                      ? '#fafafa'
                      : '#18181b'
                    : 'transparent',
                  color: active
                    ? themeMode === 'dark'
                      ? '#18181b'
                      : '#fafafa'
                    : 'inherit',
                }}
              >
                {r.title} <span style={{ opacity: 0.6 }}>({r.path})</span>
              </button>
            );
          })}
        </nav>

        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {(['desktop', 'tablet', 'mobile'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewport(m)}
              style={{
                padding: '0.3rem 0.6rem',
                borderRadius: '999px',
                fontSize: '0.75rem',
                border: `1px solid ${themeMode === 'dark' ? '#3f3f46' : '#d4d4d8'}`,
                background: viewport === m ? (themeMode === 'dark' ? '#27272a' : '#e4e4e7') : 'transparent',
                color: 'inherit',
                cursor: 'pointer',
              }}
            >
              {m}
            </button>
          ))}
          <button
            type="button"
            onClick={toggleTheme}
            style={{
              padding: '0.3rem 0.65rem',
              borderRadius: '999px',
              fontSize: '0.75rem',
              border: `1px solid ${themeMode === 'dark' ? '#3f3f46' : '#d4d4d8'}`,
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
            }}
          >
            {themeMode === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            style={{
              padding: '0.3rem 0.65rem',
              borderRadius: '999px',
              fontSize: '0.75rem',
              border: `1px solid ${themeMode === 'dark' ? '#3f3f46' : '#d4d4d8'}`,
              background: inspectorOpen ? (themeMode === 'dark' ? '#27272a' : '#e4e4e7') : 'transparent',
              color: 'inherit',
              cursor: 'pointer',
            }}
          >
            Inspector {app.tree.errors.length > 0 ? `(${app.tree.errors.length} err)` : ''}
          </button>
        </div>
      </header>

      {/* Main split: Plugin Stage + Inspector */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <main
          style={{
            flex: 1,
            overflow: 'auto',
            display: 'flex',
            justifyContent: 'center',
            padding: viewport === 'desktop' ? 0 : '1rem',
          }}
        >
          <div
            style={{
              width: widthMap[viewport],
              maxWidth: '100%',
              height: '100%',
              background: themeMode === 'dark' ? '#09090b' : '#ffffff',
              boxShadow: viewport === 'desktop' ? 'none' : '0 8px 30px rgba(0,0,0,0.12)',
              borderRadius: viewport === 'desktop' ? 0 : '16px',
              overflow: 'auto',
            }}
          >
            <Routes>
              {app.routes.map((r) => (
                <Route
                  key={r.extensionId}
                  path={r.path}
                  element={
                    <PluginErrorBoundary pluginId={r.pluginId} extensionId={r.extensionId}>
                      {r.element}
                    </PluginErrorBoundary>
                  }
                />
              ))}
              <Route
                path="*"
                element={
                  <div style={{ padding: '2rem', opacity: 0.7 }}>
                    No route registered at <code>{location.pathname}</code>.
                  </div>
                }
              />
            </Routes>
          </div>
        </main>

        {inspectorOpen && (
          <aside
            aria-label="Harness Inspector"
            style={{
              width: '360px',
              maxWidth: '40vw',
              borderLeft: `1px solid ${themeMode === 'dark' ? '#27272a' : '#e4e4e7'}`,
              background: themeMode === 'dark' ? '#18181b' : '#fafafa',
              display: 'flex',
              flexDirection: 'column',
              fontSize: '0.8rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: '0.25rem',
                padding: '0.5rem',
                borderBottom: `1px solid ${themeMode === 'dark' ? '#27272a' : '#e4e4e7'}`,
              }}
            >
              {(['tree', 'apis', 'routes', 'alerts'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  style={{
                    padding: '0.3rem 0.6rem',
                    borderRadius: '999px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    background: tab === t ? (themeMode === 'dark' ? '#27272a' : '#e4e4e7') : 'transparent',
                    color: 'inherit',
                  }}
                >
                  {t === 'alerts' ? `alerts (${alerts.length})` : t}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflow: 'auto', padding: '0.75rem' }}>
              {tab === 'tree' && (
                <>
                  <div style={{ marginBottom: '0.5rem', opacity: 0.7 }}>
                    Plugins: {app.plugins.map((p) => p.id).join(', ')} · Errors: {app.tree.errors.length} · Orphans:{' '}
                    {app.tree.orphans.length}
                  </div>
                  <pre style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    {app.tree.root.toString()}
                  </pre>
                </>
              )}
              {tab === 'apis' && (
                <ul style={{ margin: 0, paddingLeft: '1rem', lineHeight: 1.8 }}>
                  {app.apis.ids().map((id) => (
                    <li key={id}>
                      <code>{id}</code>
                    </li>
                  ))}
                </ul>
              )}
              {tab === 'routes' && (
                <ul style={{ margin: 0, paddingLeft: '1rem', lineHeight: 1.8 }}>
                  {app.routes.map((r) => (
                    <li key={r.extensionId}>
                      <code>{r.path}</code> — {r.title} <span style={{ opacity: 0.6 }}>({r.extensionId})</span>
                    </li>
                  ))}
                </ul>
              )}
              {tab === 'alerts' && (
                <div>
                  {alerts.length === 0 ? (
                    <p style={{ opacity: 0.6, margin: 0 }}>No notifications posted yet.</p>
                  ) : (
                    alerts.map((a) => (
                      <div
                        key={a.id}
                        style={{
                          padding: '0.5rem',
                          marginBottom: '0.5rem',
                          borderRadius: '8px',
                          border: `1px solid ${themeMode === 'dark' ? '#3f3f46' : '#e4e4e7'}`,
                        }}
                      >
                        <strong>[{a.severity}]</strong> {a.title ? `${a.title}: ` : ''}
                        {a.message}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive standalone dev harness for developing a plugin in complete isolation.
 *
 * @public
 */
export function PluginDevHarness({
  plugins,
  config,
  routeBindings,
  initialPath,
}: PluginDevHarnessProps) {
  const app = useMemo(
    () => createApp({ plugins, config, routeBindings }),
    [plugins, config, routeBindings],
  );
  const startPath = initialPath ?? app.routes[0]?.path ?? '/';

  return (
    <ApiContext.Provider value={app.apis}>
      <RouteResolverContext.Provider value={app.routeResolver}>
        <MemoryRouter initialEntries={[startPath]}>
          <HarnessShell app={app} />
        </MemoryRouter>
      </RouteResolverContext.Provider>
    </ApiContext.Provider>
  );
}
