import type { ReactElement } from 'react';
import { createExtensionBlueprint } from '../wiring/createExtensionBlueprint';
import { coreExtensionData } from '../wiring/coreExtensionData';
import { createRouteRef, type RouteRef } from '../routing/RouteRef';

/** @public */
export interface PageBlueprintParams {
  defaultPath: string;
  defaultTitle: string;
  element: ReactElement;
  /** Optional shared RouteRef so a NavItemBlueprint or ExternalRouteRef can target this page. */
  routeRef?: RouteRef;
}

/** @public */
export interface PageBlueprintConfig {
  path?: string;
  title?: string;
}

/**
 * Contributes a top-level route to the app. Attach point: `app/root` → `routes`.
 * The page element is rendered by the host inside a per-extension error boundary.
 *
 * @public */
export const PageBlueprint = createExtensionBlueprint<
  PageBlueprintParams,
  PageBlueprintConfig,
  Record<string, never>
>({
  kind: 'page',
  attachTo: { id: 'app/root', input: 'routes' },
  output: [
    coreExtensionData.routePath,
    coreExtensionData.routeRef,
    coreExtensionData.reactElement,
    coreExtensionData.title,
  ],
  factory(params, ctx) {
    const path = ctx.config.path ?? params.defaultPath;
    const title = ctx.config.title ?? params.defaultTitle;
    if (!path.startsWith('/')) {
      throw new Error(`PageBlueprint: path "${path}" must start with "/"`);
    }
    const routeRef = params.routeRef ?? createRouteRef({ id: `route:${ctx.node.id}` });
    return [
      { id: coreExtensionData.routePath.id, value: path },
      { id: coreExtensionData.routeRef.id, value: routeRef },
      { id: coreExtensionData.title.id, value: title },
      { id: coreExtensionData.reactElement.id, value: params.element },
    ];
  },
});
