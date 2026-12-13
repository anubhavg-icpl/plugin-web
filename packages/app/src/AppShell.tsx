import { Suspense, useEffect, useMemo, useState } from 'react';
import {
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Boxes, Command, Menu, Moon, Sun, X } from 'lucide-react';
import {
  ApiContext,
  RouteResolverContext,
  notificationApiRef,
  themeApiRef,
} from '@plugin-web/frontend-plugin-api';
import {
  DefaultNotificationApi,
  PluginErrorBoundary,
  type PluginWebApp,
} from '@plugin-web/frontend-app-api';
import {
  Badge,
  Button,
  CommandPalette,
  EmptyState,
  IconButton,
  ToastStack,
  type PaletteCommand,
  type ToastItem,
} from '@plugin-web/ui-kit';

export interface AppShellProps {
  app: PluginWebApp;
}

function ShellChrome({ app }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const themeApi = app.apis.get(themeApiRef);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(
    () => themeApi?.resolved() ?? 'light',
  );

  const appTitle = app.config.getOptionalString('app.title') ?? 'PluginWeb';

  // Subscribe to ThemeApi changes.
  useEffect(() => {
    if (!themeApi) return undefined;
    return themeApi.subscribe(() => setResolvedTheme(themeApi.resolved()));
  }, [themeApi]);

  // Subscribe to NotificationApi stream for toasts.
  useEffect(() => {
    const notif = app.apis.get(notificationApiRef);
    if (!(notif instanceof DefaultNotificationApi)) return undefined;
    return notif.subscribe((entry) => {
      setToasts((prev) => [...prev, entry]);
      if (entry.duration && entry.duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== entry.id));
        }, entry.duration);
      }
    });
  }, [app]);

  // Close mobile nav drawer on route change.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  // Global Cmd/Ctrl + K command palette shortcut.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    themeApi?.setMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const allCommands = useMemo<PaletteCommand[]>(() => {
    const navCmds: PaletteCommand[] = app.navItems.map((item) => ({
      id: `nav:${item.extensionId}`,
      title: `Go to ${item.title}`,
      section: 'Navigation',
      run: () => navigate(item.path),
    }));
    const themeCmd: PaletteCommand = {
      id: 'app:toggle-theme',
      title: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} theme`,
      section: 'App',
      run: toggleTheme,
    };
    return [...navCmds, ...app.commands, themeCmd];
  }, [app.navItems, app.commands, navigate, resolvedTheme]);

  const navList = (
    <nav aria-label="Plugin navigation" className="flex flex-1 flex-col gap-1 p-2.5">
      {app.navItems.map((item) => (
        <NavLink
          key={item.extensionId}
          to={item.path}
          end={item.path === '/'}
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)] ${
              isActive
                ? 'bg-select-soft text-select-text'
                : 'text-fg-muted hover:bg-subtle hover:text-fg'
            }`
          }
        >
          <span className="shrink-0">{item.icon}</span>
          <span className="truncate">{item.title}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-fg">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface md:flex">
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-xl bg-inverse text-inverse-fg">
              <Boxes className="size-4" strokeWidth={1.75} />
            </span>
            <span className="text-[14.5px] font-semibold tracking-tight text-fg">{appTitle}</span>
          </div>
          <Badge size="sm" tone="neutral">
            v0.1
          </Badge>
        </div>

        {navList}

        <div className="border-t border-border p-3 text-[11.5px] text-fg-subtle">
          <div className="flex items-center justify-between">
            <span>{app.plugins.length} plugins loaded</span>
            <span>Web-only</span>
          </div>
        </div>
      </aside>

      {/* Mobile Nav Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-[var(--scrim)] md:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="flex h-full w-64 flex-col bg-surface shadow-[var(--shadow-overlay)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <span className="text-[14.5px] font-semibold text-fg">{appTitle}</span>
              <IconButton aria-label="Close navigation" size="sm" onClick={() => setMobileNavOpen(false)}>
                <X className="size-4" />
              </IconButton>
            </div>
            {navList}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4">
          <div className="flex items-center gap-2">
            <span className="md:hidden">
              <IconButton aria-label="Open navigation" size="sm" onClick={() => setMobileNavOpen(true)}>
                <Menu className="size-4" />
              </IconButton>
            </span>
            <span className="text-[13.5px] font-medium text-fg-muted md:hidden">{appTitle}</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leadingIcon={<Command className="size-3.5" />}
              shortcut={['⌘', 'K']}
              onClick={() => setPaletteOpen(true)}
            >
              Commands
            </Button>
            <IconButton
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              variant="outline"
              size="sm"
              onClick={toggleTheme}
            >
              {resolvedTheme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </IconButton>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-auto">
          <Routes>
            {app.routes.map((route) => (
              <Route
                key={route.extensionId}
                path={route.path}
                element={
                  <PluginErrorBoundary pluginId={route.pluginId} extensionId={route.extensionId}>
                    <Suspense
                      fallback={
                        <div className="flex h-full items-center justify-center p-6 text-sm text-fg-muted">
                          Loading {route.title}...
                        </div>
                      }
                    >
                      {route.element}
                    </Suspense>
                  </PluginErrorBoundary>
                }
              />
            ))}
            <Route
              path="*"
              element={
                <div className="flex h-full items-center justify-center p-6">
                  <EmptyState
                    meta="404"
                    headingAs="h1"
                    title="Page not found"
                    description={`No active plugin registered a route at "${location.pathname}".`}
                    primaryAction={{
                      label: 'Go to Overview',
                      onClick: () => navigate(app.routes[0]?.path ?? '/'),
                    }}
                  />
                </div>
              }
            />
          </Routes>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={allCommands}
      />
      <ToastStack
        items={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

/** Root provider wrapper binding the resolved `PluginWebApp` to React context. */
export function AppRoot({ app }: AppShellProps) {
  return (
    <ApiContext.Provider value={app.apis}>
      <RouteResolverContext.Provider value={app.routeResolver}>
        <ShellChrome app={app} />
      </RouteResolverContext.Provider>
    </ApiContext.Provider>
  );
}
