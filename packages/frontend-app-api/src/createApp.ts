import {
  createApiRef,
  createApiFactory,
  createConfigReader,
  coreExtensionData,
  type AnyApiFactory,
  type CommandItem,
  type ConfigReader,
  type FrontendPlugin,
  type NavTarget,
  type RouteRef,
  type RouteResolver,
} from '@plugin-web/frontend-plugin-api';
import type { ReactNode } from 'react';
import { ApiRegistry } from './apis/ApiRegistry';
import { createDefaultApiFactories } from './apis/defaultApis';
import { APP_ROOT_ID, resolveAppTree, type AppTree } from './tree/resolveAppTree';
import { createRouteResolver, type RouteBindings } from './routing/RouteBinder';

/** Introspection API exposing the resolved extension tree and plugins. @public */
export interface AppTreeApi {
  readonly tree: AppTree;
  readonly plugins: readonly FrontendPlugin[];
}

/** @public */
export const appTreeApiRef = createApiRef<AppTreeApi>({
  id: 'plugin-web.app-tree',
  description: 'Resolved extension tree & plugin registry',
});

/** @public */
export interface ResolvedRoute {
  readonly extensionId: string;
  readonly pluginId: string;
  readonly path: string;
  readonly title: string;
  readonly routeRef: RouteRef;
  readonly element: ReactNode;
}

/** @public */
export interface ResolvedNavItem extends NavTarget {
  readonly extensionId: string;
  readonly pluginId: string;
  readonly path: string;
}

/** @public */
export interface ResolvedSettingsSection {
  readonly extensionId: string;
  readonly pluginId: string;
  readonly title: string;
  readonly order: number;
  readonly element: ReactNode;
}

/** @public */
export interface PluginWebApp {
  readonly tree: AppTree;
  readonly apis: ApiRegistry;
  readonly config: ConfigReader;
  readonly routeResolver: RouteResolver;
  readonly plugins: readonly FrontendPlugin[];
  readonly routes: readonly ResolvedRoute[];
  readonly navItems: readonly ResolvedNavItem[];
  readonly commands: readonly CommandItem[];
  readonly settings: readonly ResolvedSettingsSection[];
}

/** @public */
export interface CreateAppOptions {
  plugins: readonly FrontendPlugin[];
  config?: Record<string, unknown> | ConfigReader;
  /** Additional or overriding API factories (applied after defaults and plugin APIs). */
  apis?: readonly AnyApiFactory[];
  /** Explicit bindings for `ExternalRouteRef`s. */
  routeBindings?: RouteBindings;
}

/**
 * Instantiates the microkernel: builds the DI container, resolves the extension tree,
 * collects routes/nav/commands/settings, and binds `RouteRef`s.
 *
 * @public
 */
export function createApp(options: CreateAppOptions): PluginWebApp {
  const config: ConfigReader =
    options.config && typeof (options.config as ConfigReader).getString === 'function'
      ? (options.config as ConfigReader)
      : createConfigReader(options.config ?? {});

  const apis = ApiRegistry.from(createDefaultApiFactories(config));

  const tree = resolveAppTree({
    plugins: options.plugins,
    config,
    apis,
    onApiFactory: (factory) => apis.register(factory),
  });

  // Host/test overrides always win over defaults and plugin-provided APIs.
  for (const override of options.apis ?? []) {
    apis.register(override);
  }

  apis.register(createApiFactory(appTreeApiRef, { tree, plugins: options.plugins }));

  const routeResolver = createRouteResolver(tree, options.routeBindings);

  const routes: ResolvedRoute[] = [];
  for (const node of tree.root.attachments.get('routes') ?? []) {
    const d = node.data;
    if (!d) continue;
    const path = d.get(coreExtensionData.routePath);
    const routeRef = d.get(coreExtensionData.routeRef);
    const element = d.get(coreExtensionData.reactElement);
    const title = d.get(coreExtensionData.title) ?? node.id;
    if (path && routeRef && element !== undefined) {
      routes.push({
        extensionId: node.id,
        pluginId: node.spec.pluginId,
        path,
        title,
        routeRef,
        element,
      });
    }
  }

  const navItems: ResolvedNavItem[] = [];
  for (const node of tree.root.attachments.get('nav') ?? []) {
    const target = node.data?.get(coreExtensionData.navTarget);
    if (!target) continue;
    const path = routeResolver.resolve(target.routeRef);
    if (!path) continue;
    navItems.push({
      ...target,
      extensionId: node.id,
      pluginId: node.spec.pluginId,
      path,
    });
  }
  navItems.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));

  const commands: CommandItem[] = [];
  for (const data of tree.getInputData(APP_ROOT_ID, 'commands')) {
    const cmd = data.get(coreExtensionData.command);
    if (cmd) commands.push(cmd);
  }

  const settings: ResolvedSettingsSection[] = [];
  for (const node of tree.root.attachments.get('settings') ?? []) {
    const d = node.data;
    if (!d) continue;
    const title = d.get(coreExtensionData.title);
    const element = d.get(coreExtensionData.reactElement);
    const order = d.get(coreExtensionData.order) ?? 100;
    if (title && element !== undefined) {
      settings.push({
        extensionId: node.id,
        pluginId: node.spec.pluginId,
        title,
        order,
        element,
      });
    }
  }
  settings.sort((a, b) => a.order - b.order);

  return {
    tree,
    apis,
    config,
    routeResolver,
    plugins: options.plugins,
    routes,
    navItems,
    commands,
    settings,
  };
}
