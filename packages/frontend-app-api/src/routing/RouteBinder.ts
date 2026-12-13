import {
  coreExtensionData,
  type ExternalRouteRef,
  type RouteRef,
  type RouteResolver,
} from '@plugin-web/frontend-plugin-api';
import { APP_ROOT_ID, type AppTree } from '../tree/resolveAppTree';

/** @public */
export type RouteBindings = ReadonlyMap<string, RouteRef> | Record<string, RouteRef>;

/**
 * Builds a `RouteResolver` from the instantiated `AppTree`'s routes plus explicit
 * bindings for `ExternalRouteRef`s (no plugin-to-plugin imports).
 *
 * @public
 */
export function createRouteResolver(tree: AppTree, externalBindings?: RouteBindings): RouteResolver {
  const refToPath = new Map<string, string>();

  for (const data of tree.getInputData(APP_ROOT_ID, 'routes')) {
    const ref = data.get(coreExtensionData.routeRef);
    const path = data.get(coreExtensionData.routePath);
    if (ref && path) {
      refToPath.set(ref.id, path);
    }
  }

  const extToTarget = new Map<string, string>();
  if (externalBindings) {
    const entries =
      externalBindings instanceof Map
        ? Array.from(externalBindings.entries())
        : Object.entries(externalBindings);
    for (const [extId, targetRef] of entries) {
      extToTarget.set(extId, targetRef.id);
    }
  }

  return {
    resolve(ref: RouteRef | ExternalRouteRef): string | undefined {
      if (ref.$$type === '@plugin-web/RouteRef') {
        return refToPath.get(ref.id);
      }
      const targetId = extToTarget.get(ref.id);
      return targetId ? refToPath.get(targetId) : undefined;
    },
  };
}
