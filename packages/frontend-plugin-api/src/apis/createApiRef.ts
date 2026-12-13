import { createContext, useContext } from 'react';

/** @public */
export interface ApiHolder {
  get<T>(ref: ApiRef<T>): T | undefined;
}

/** @public */
export interface ApiRef<T> {
  readonly $$type: '@plugin-web/ApiRef';
  readonly id: string;
  readonly description?: string;
  /** Phantom type carrier — never assigned at runtime. */
  readonly T: T;
}

/** @public */
export interface ApiRefOptions {
  id: string;
  /** Short description shown in the inspector / harness. */
  description?: string;
}

/**
 * Resolved dependency values keyed by the names given in `createApiFactory(ref, factory, deps)`.
 *
 * @public
 */
export type ApiRefToDep<TDeps extends Record<string, ApiRef<unknown>>> = {
  [K in keyof TDeps]: TDeps[K] extends ApiRef<infer U> ? U : never;
};

/** @public */
export interface ApiFactory<
  TApi = unknown,
  TImpl extends TApi = TApi,
  TDeps extends Record<string, ApiRef<unknown>> = Record<string, ApiRef<unknown>>,
> {
  readonly $$type: '@plugin-web/ApiFactory';
  readonly ref: ApiRef<TApi>;
  readonly deps: TDeps;
  /** Receives the *resolved* dependency implementations. */
  readonly factory: (deps: ApiRefToDep<TDeps>) => TImpl;
}

/** @public */
export type AnyApiFactory = ApiFactory<any, any, any>;

/**
 * Creates an `ApiRef` for a contract type.
 *
 * @public
 */
export function createApiRef<T>(options: ApiRefOptions): ApiRef<T> {
  if (!options.id || typeof options.id !== 'string') {
    throw new Error('createApiRef requires a non-empty string id');
  }
  return Object.freeze({
    $$type: '@plugin-web/ApiRef',
    id: options.id,
    description: options.description,
    T: undefined as unknown as T,
  });
}

/**
 * Defines an API implementation.
 * - `createApiFactory(ref, impl)` — register a ready value.
 * - `createApiFactory(ref, factory, deps)` — lazily build it from other APIs (resolved by the registry).
 *
 * @public
 */
export function createApiFactory<TApi, TImpl extends TApi>(
  ref: ApiRef<TApi>,
  impl: TImpl,
): ApiFactory<TApi, TImpl, Record<string, never>>;
export function createApiFactory<TApi, TImpl extends TApi, TDeps extends Record<string, ApiRef<unknown>>>(
  ref: ApiRef<TApi>,
  factory: (deps: ApiRefToDep<TDeps>) => TImpl,
  deps: TDeps,
): ApiFactory<TApi, TImpl, TDeps>;
export function createApiFactory<TApi, TImpl extends TApi, TDeps extends Record<string, ApiRef<unknown>>>(
  ref: ApiRef<TApi>,
  implOrFactory: TImpl | ((deps: ApiRefToDep<TDeps>) => TImpl),
  deps?: TDeps,
): ApiFactory<TApi, TImpl, TDeps> {
  if (arguments.length >= 3) {
    return Object.freeze({
      $$type: '@plugin-web/ApiFactory',
      ref,
      deps: deps as TDeps,
      factory: implOrFactory as (deps: ApiRefToDep<TDeps>) => TImpl,
    });
  }
  const impl = implOrFactory as TImpl;
  return Object.freeze({
    $$type: '@plugin-web/ApiFactory',
    ref,
    deps: {} as TDeps,
    factory: () => impl,
  });
}

/** @internal */
export const ApiContext = createContext<ApiHolder | undefined>(undefined);

/**
 * React hook returning the implementation for an `ApiRef`. Must be called within the app tree
 * (the host and harness both provide the holder).
 *
 * @public
 */
export function useApi<T>(ref: ApiRef<T>): T {
  const holder = useContext(ApiContext);
  const impl = holder?.get(ref);
  if (impl === undefined) {
    throw new Error(`useApi: API "${ref.id}" is not available. Is the providing plugin enabled?`);
  }
  return impl;
}

/** @public */
export function useApiHolder(): ApiHolder {
  const holder = useContext(ApiContext);
  if (!holder) {
    throw new Error('useApiHolder: must be called inside an <ApiProvider>.');
  }
  return holder;
}

/** @internal */
export function isApiRef(value: unknown): value is ApiRef<unknown> {
  return typeof value === 'object' && value !== null && (value as { $$type?: string }).$$type === '@plugin-web/ApiRef';
}

/** @internal */
export function isApiFactory(value: unknown): value is AnyApiFactory {
  return (
    typeof value === 'object' && value !== null && (value as { $$type?: string }).$$type === '@plugin-web/ApiFactory'
  );
}
