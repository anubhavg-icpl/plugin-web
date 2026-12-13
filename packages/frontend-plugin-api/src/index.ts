/**
 * Public SDK for plugin-web plugins.
 * Everything a plugin may import lives behind this single entry point.
 *
 * @packageDocumentation
 */

// Wiring
export {
  createExtensionDataRef,
  isExtensionDataRef,
  type ExtensionDataRef,
  type ExtensionDataRefOptions,
} from './wiring/createExtensionDataRef';
export {
  createExtensionInput,
  type ExtensionInput,
  type ExtensionInputConfig,
  type ResolvedExtensionInputs,
  type ResolvedExtensionInputValues,
} from './wiring/createExtensionInput';
export {
  createExtension,
  createExtensionDataContainer,
  dataValue,
  resolveExtensionId,
  type ExtensionDefinition,
  type AnyExtensionDefinition,
  type ExtensionAttachTo,
  type ExtensionDataValue,
  type ExtensionDataContainer,
  type ExtensionFactoryContext,
  type CreateExtensionOptions,
} from './wiring/createExtension';
export {
  createExtensionBlueprint,
  type ExtensionBlueprint,
  type ExtensionBlueprintOptions,
  type MakeBlueprintExtensionOptions,
} from './wiring/createExtensionBlueprint';
export { coreExtensionData, type CommandItem, type NavTarget } from './wiring/coreExtensionData';
export {
  createFrontendPlugin,
  type FrontendPlugin,
  type CreateFrontendPluginOptions,
} from './wiring/createFrontendPlugin';

// Blueprints
export { PageBlueprint, type PageBlueprintParams, type PageBlueprintConfig } from './blueprints/PageBlueprint';
export {
  NavItemBlueprint,
  type NavItemBlueprintParams,
  type NavItemBlueprintConfig,
} from './blueprints/NavItemBlueprint';
export { ApiBlueprint, type ApiBlueprintParams } from './blueprints/ApiBlueprint';
export { CommandBlueprint, type CommandBlueprintParams } from './blueprints/CommandBlueprint';
export { SettingsBlueprint, type SettingsBlueprintParams } from './blueprints/SettingsBlueprint';

// APIs
export {
  createApiRef,
  createApiFactory,
  isApiRef,
  isApiFactory,
  useApi,
  useApiHolder,
  type ApiRef,
  type ApiHolder,
  type ApiFactory,
  type AnyApiFactory,
  type ApiRefToDep,
  type ApiRefOptions,
} from './apis/createApiRef';
export {
  storageApiRef,
  notificationApiRef,
  eventBusApiRef,
  themeApiRef,
  configApiRef,
  artifactCatalogApiRef,
  appTreeApiRef,
  runtimePluginApiRef,
  type StorageApi,
  type StorageBucket,
  type NotificationApi,
  type Notification,
  type EventBusApi,
  type ThemeApi,
  type ArtifactRecord,
  type ArtifactCatalogApi,
  type AppTreeNodeInfo,
  type AppTreeInfo,
  type AppTreeApi,
  type RuntimePluginEntry,
  type RuntimePluginApi,
} from './apis/contracts';

// Routing
export {
  createRouteRef,
  createExternalRouteRef,
  type RouteRef,
  type ExternalRouteRef,
} from './routing/RouteRef';
export { useRouteRef, useOptionalRouteRef, type RouteResolver } from './routing/useRouteRef';

// Config
export { createConfigReader, type ConfigReader } from './config/ConfigReader';

// Internal (used by frontend-app-api and the harness; not for plugins)
/** @internal */
export { ApiContext } from './apis/createApiRef';
/** @internal */
export { RouteResolverContext } from './routing/useRouteRef';
