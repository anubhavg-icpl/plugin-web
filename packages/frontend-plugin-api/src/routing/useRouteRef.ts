import { createContext, useContext } from 'react';
import type { ExternalRouteRef, RouteRef } from './RouteRef';
import { isRouteRef } from './RouteRef';

/**
 * Resolves `RouteRef`s and `ExternalRouteRef`s to concrete URL paths.
 * Provided by the host (and the harness) once the extension tree is known.
 *
 * @public
 */
export interface RouteResolver {
  resolve(ref: RouteRef | ExternalRouteRef): string | undefined;
}

/** @internal */
export const RouteResolverContext = createContext<RouteResolver | undefined>(undefined);

/**
 * Returns a function producing the path for a route ref.
 * Throws if the target is not bound (broken link is a programming error).
 *
 * @public
 */
export function useRouteRef(ref: RouteRef | ExternalRouteRef): () => string {
  const resolver = useContext(RouteResolverContext);
  return () => {
    const path = resolver?.resolve(ref);
    if (path === undefined) {
      const kind = isRouteRef(ref) ? 'RouteRef' : 'ExternalRouteRef';
      throw new Error(`${kind} "${ref.id}" is not bound to a path`);
    }
    return path;
  };
}

/**
 * Returns a function producing the path for an external route ref, or `undefined` when unbound.
 *
 * @public
 */
export function useOptionalRouteRef(ref: ExternalRouteRef): () => string | undefined {
  const resolver = useContext(RouteResolverContext);
  return () => resolver?.resolve(ref);
}
