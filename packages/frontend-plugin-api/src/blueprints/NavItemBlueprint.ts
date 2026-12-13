import type { ReactNode } from 'react';
import { createExtensionBlueprint } from '../wiring/createExtensionBlueprint';
import { coreExtensionData } from '../wiring/coreExtensionData';
import type { RouteRef } from '../routing/RouteRef';

/** @public */
export interface NavItemBlueprintParams {
  routeRef: RouteRef;
  title: string;
  icon?: ReactNode;
  order?: number;
}

/** @public */
export interface NavItemBlueprintConfig {
  title?: string;
  order?: number;
}

/**
 * Adds an entry to the sidebar. Attach point: `app/root` → `nav`.
 *
 * @public */
export const NavItemBlueprint = createExtensionBlueprint<
  NavItemBlueprintParams,
  NavItemBlueprintConfig,
  Record<string, never>
>({
  kind: 'nav-item',
  attachTo: { id: 'app/root', input: 'nav' },
  output: [coreExtensionData.navTarget],
  factory(params, ctx) {
    return [
      {
        id: coreExtensionData.navTarget.id,
        value: {
          routeRef: params.routeRef,
          title: ctx.config.title ?? params.title,
          icon: params.icon,
          order: ctx.config.order ?? params.order ?? 100,
          extensionId: ctx.node.id,
        },
      },
    ];
  },
});
