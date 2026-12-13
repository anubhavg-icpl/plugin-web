import type { ReactNode } from 'react';
import { createExtensionDataRef } from './createExtensionDataRef';
import type { RouteRef } from '../routing/RouteRef';
import type { AnyApiFactory } from '../apis/createApiRef';

/**
 * Standard extension data refs used across the platform.
 *
 * @public
 */
export const coreExtensionData = {
  title: createExtensionDataRef<string>().with({ id: 'core.title' }),
  icon: createExtensionDataRef<ReactNode>().with({ id: 'core.icon' }),
  reactElement: createExtensionDataRef<ReactNode>().with({ id: 'core.reactElement' }),
  routePath: createExtensionDataRef<string>().with({ id: 'core.routing.path' }),
  routeRef: createExtensionDataRef<RouteRef>().with({ id: 'core.routing.ref' }),
  apiFactory: createExtensionDataRef<AnyApiFactory>().with({ id: 'core.api.factory' }),
  command: createExtensionDataRef<CommandItem>().with({ id: 'core.command' }),
  navTarget: createExtensionDataRef<NavTarget>().with({ id: 'core.nav.target' }),
  order: createExtensionDataRef<number>().with({ id: 'core.order' }),
} as const;

/** @public */
export interface CommandItem {
  id: string;
  title: string;
  section?: string;
  shortcut?: string;
  run: () => void | Promise<void>;
}

/** @public */
export interface NavTarget {
  routeRef: RouteRef;
  title: string;
  icon?: ReactNode;
  order?: number;
}
