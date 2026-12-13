import { type ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import {
  ApiContext,
  RouteResolverContext,
  type AnyApiFactory,
  type FrontendPlugin,
} from '@plugin-web/frontend-plugin-api';
import {
  createApp,
  PluginErrorBoundary,
  type ApiRegistry,
  type AppTree,
  type DefaultEventBusApi,
  type DefaultNotificationApi,
  type MemoryStorageApi,
  type PluginWebApp,
  type RouteBindings,
} from '@plugin-web/frontend-app-api';
import { mockApis } from './mockApis';

/** @public */
export interface PluginTestHarnessOptions {
  plugins: readonly FrontendPlugin[];
  apis?: readonly AnyApiFactory[];
  config?: Record<string, unknown>;
  routeBindings?: RouteBindings;
}

/** @public */
export interface PluginTestHarness {
  readonly app: PluginWebApp;
  readonly tree: AppTree;
  readonly apis: ApiRegistry;
  readonly storage: MemoryStorageApi;
  readonly notifications: DefaultNotificationApi;
  readonly eventBus: DefaultEventBusApi;
  /** Render the resolved routes inside a MemoryRouter + ApiContext + RouteResolverContext. */
  render(initialPath?: string): RenderResult;
  /** Render an arbitrary React element wired to this harness's APIs & routes. */
  renderElement(element: ReactNode, initialPath?: string): RenderResult;
  /** Asserts that no extensions threw during tree resolution and no orphans exist. */
  assertHealthy(): void;
}

/**
 * Creates a hermetic test harness for one or more plugins.
 * Uses in-memory StorageApi, observable NotificationApi, and isolated EventBusApi by default.
 *
 * @public
 */
export function createPluginTestHarness(options: PluginTestHarnessOptions): PluginTestHarness {
  // Ensure jsdom test environments support ResizeObserver (needed by Tabs, React Flow, etc.)
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }

  const storageMock = mockApis.storage();
  const notifMock = mockApis.notification();
  const busMock = mockApis.eventBus();
  const themeMock = mockApis.theme('light');

  const app = createApp({
    plugins: options.plugins,
    config: options.config,
    routeBindings: options.routeBindings,
    apis: [
      storageMock.factory,
      notifMock.factory,
      busMock.factory,
      themeMock.factory,
      ...(options.apis ?? []),
    ],
  });

  const renderElement = (element: ReactNode, initialPath = '/'): RenderResult =>
    render(
      <ApiContext.Provider value={app.apis}>
        <RouteResolverContext.Provider value={app.routeResolver}>
          <MemoryRouter initialEntries={[initialPath]}>{element}</MemoryRouter>
        </RouteResolverContext.Provider>
      </ApiContext.Provider>,
    );

  const renderApp = (initialPath?: string): RenderResult => {
    const startPath = initialPath ?? app.routes[0]?.path ?? '/';
    return renderElement(
      <Routes>
        {app.routes.map((route) => (
          <Route
            key={route.extensionId}
            path={route.path}
            element={
              <PluginErrorBoundary pluginId={route.pluginId} extensionId={route.extensionId}>
                {route.element}
              </PluginErrorBoundary>
            }
          />
        ))}
        <Route path="*" element={<div data-testid="harness-not-found">Route not found</div>} />
      </Routes>,
      startPath,
    );
  };

  return {
    app,
    tree: app.tree,
    apis: app.apis,
    storage: storageMock.impl,
    notifications: notifMock.impl,
    eventBus: busMock.impl,
    render: renderApp,
    renderElement,
    assertHealthy() {
      if (app.tree.errors.length > 0) {
        const msgs = app.tree.errors.map((e) => `${e.nodeId}: ${e.error.message}`).join('; ');
        throw new Error(`Harness found extension tree errors: ${msgs}`);
      }
      if (app.tree.orphans.length > 0) {
        const ids = app.tree.orphans.map((o) => o.id).join(', ');
        throw new Error(`Harness found orphan extensions: ${ids}`);
      }
    },
  };
}

/**
 * Convenience helper mirroring Backstage's `renderInTestApp`.
 *
 * @public
 */
export function renderInTestApp(harness: PluginTestHarness, initialPath?: string): RenderResult {
  return harness.render(initialPath);
}
