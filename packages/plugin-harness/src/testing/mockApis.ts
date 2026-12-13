import {
  createApiFactory,
  createConfigReader,
  storageApiRef,
  notificationApiRef,
  eventBusApiRef,
  themeApiRef,
  configApiRef,
  type AnyApiFactory,
} from '@plugin-web/frontend-plugin-api';
import {
  MemoryStorageApi,
  DefaultNotificationApi,
  DefaultEventBusApi,
  DefaultThemeApi,
} from '@plugin-web/frontend-app-api';

/**
 * Convenience builders for isolated mock APIs used inside harness tests
 * (inspired by Backstage's `mockApis`).
 *
 * @public
 */
export const mockApis = {
  storage(): { factory: AnyApiFactory; impl: MemoryStorageApi } {
    const impl = new MemoryStorageApi();
    return { impl, factory: createApiFactory(storageApiRef, impl) };
  },
  notification(): { factory: AnyApiFactory; impl: DefaultNotificationApi } {
    const impl = new DefaultNotificationApi();
    return { impl, factory: createApiFactory(notificationApiRef, impl) };
  },
  eventBus(): { factory: AnyApiFactory; impl: DefaultEventBusApi } {
    const impl = new DefaultEventBusApi();
    return { impl, factory: createApiFactory(eventBusApiRef, impl) };
  },
  theme(mode: 'light' | 'dark' | 'system' = 'light'): { factory: AnyApiFactory; impl: DefaultThemeApi } {
    const impl = new DefaultThemeApi(mode);
    return { impl, factory: createApiFactory(themeApiRef, impl) };
  },
  config(data: Record<string, unknown> = {}) {
    const impl = createConfigReader(data);
    return { impl, factory: createApiFactory(configApiRef, impl) };
  },
} as const;
