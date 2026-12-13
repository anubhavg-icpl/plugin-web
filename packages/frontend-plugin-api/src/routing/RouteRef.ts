/**
 * A typed, decoupled reference to a route owned by a plugin. Create one per page.
 *
 * @public
 */
export interface RouteRef {
  readonly $$type: '@plugin-web/RouteRef';
  readonly id: string;
  /** Phantom type carrier. */
  readonly T: 'route-ref';
}

/** @public */
export interface ExternalRouteRef {
  readonly $$type: '@plugin-web/ExternalRouteRef';
  readonly id: string;
  /** Phantom type carrier. */
  readonly T: 'external-route-ref';
}

/** @public */
export function createRouteRef(options: { id: string }): RouteRef {
  assertId(options.id, 'createRouteRef');
  return Object.freeze({ $$type: '@plugin-web/RouteRef', id: options.id, T: 'route-ref' });
}

/** @public */
export function createExternalRouteRef(options: { id: string }): ExternalRouteRef {
  assertId(options.id, 'createExternalRouteRef');
  return Object.freeze({ $$type: '@plugin-web/ExternalRouteRef', id: options.id, T: 'external-route-ref' });
}

function assertId(id: string, fn: string) {
  if (!id || typeof id !== 'string') {
    throw new Error(`${fn} requires a non-empty string id`);
  }
}

/** @internal */
export function isRouteRef(value: unknown): value is RouteRef {
  return typeof value === 'object' && value !== null && (value as { $$type?: string }).$$type === '@plugin-web/RouteRef';
}

/** @internal */
export function isExternalRouteRef(value: unknown): value is ExternalRouteRef {
  return (
    typeof value === 'object' && value !== null && (value as { $$type?: string }).$$type === '@plugin-web/ExternalRouteRef'
  );
}
