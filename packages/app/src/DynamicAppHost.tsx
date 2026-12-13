import { useEffect, useMemo, useState } from 'react';
import {
  createApiFactory,
  runtimePluginApiRef,
  storageApiRef,
  type FrontendPlugin,
  type StorageApi,
} from '@plugin-web/frontend-plugin-api';
import {
  createApp,
  DefaultRuntimePluginApi,
} from '@plugin-web/frontend-app-api';
import { AppRoot } from './AppShell';

export interface DynamicAppHostProps {
  builtinPlugins: readonly FrontendPlugin[];
  config: Record<string, unknown>;
  storage: StorageApi;
  runtimePlugins: DefaultRuntimePluginApi;
}

/**
 * Re-composes the Extension Tree whenever a runtime browser ESM plugin is installed,
 * toggled, or uninstalled — hot-mounting new routes & nav items with zero rebuild.
 */
export function DynamicAppHost({
  builtinPlugins,
  config,
  storage,
  runtimePlugins,
}: DynamicAppHostProps) {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    return runtimePlugins.subscribe(() => setRevision((r) => r + 1));
  }, [runtimePlugins]);

  const app = useMemo(() => {
    const mergedPlugins = [...builtinPlugins, ...runtimePlugins.getLoadedPlugins()];
    return createApp({
      plugins: mergedPlugins,
      config,
      apis: [
        createApiFactory(storageApiRef, storage),
        createApiFactory(runtimePluginApiRef, runtimePlugins),
      ],
    });
  }, [builtinPlugins, config, storage, runtimePlugins, revision]);

  return <AppRoot app={app} />;
}
