/**
 * Microkernel runtime for plugin-web.
 *
 * @packageDocumentation
 */

export { ApiRegistry } from './apis/ApiRegistry';
export {
  MemoryStorageApi,
  BrowserStorageApi,
  DefaultNotificationApi,
  DefaultEventBusApi,
  DefaultThemeApi,
  DefaultArtifactCatalogApi,
  createDefaultApiFactories,
  type NotificationEntry,
} from './apis/defaultApis';
export {
  readAppExtensionsConfig,
  type ExtensionConfigOverride,
} from './config/readAppExtensionsConfig';
export {
  APP_ROOT_ID,
  resolveAppTree,
  type AppNodeSpec,
  type AppNode,
  type AppTree,
} from './tree/resolveAppTree';
export { createRouteResolver, type RouteBindings } from './routing/RouteBinder';
export { PluginErrorBoundary, type PluginErrorBoundaryProps } from './components/PluginErrorBoundary';
export {
  createApp,
  appTreeApiRef,
  type AppTreeApi,
  type CreateAppOptions,
  type PluginWebApp,
  type ResolvedRoute,
  type ResolvedNavItem,
  type ResolvedSettingsSection,
} from './createApp';
export {
  installRuntimeBridge,
  validateRuntimePlugin,
  loadRuntimePluginFromUrl,
  loadRuntimePluginFromCode,
  DefaultRuntimePluginApi,
  type PluginWebRuntimeBridge,
} from './runtime/runtimePluginLoader';
