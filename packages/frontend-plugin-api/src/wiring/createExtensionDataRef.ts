/**
 * Typed references to data that an extension outputs and other extensions can
 * consume as inputs. Mirrors Backstage's `createExtensionDataRef`.
 *
 * @public
 */
export interface ExtensionDataRef<T> {
  readonly $$type: '@plugin-web/ExtensionDataRef';
  readonly id: string;
  /** Phantom type carrier — never assigned at runtime. */
  readonly T: T;
}

/** @public */
export interface ExtensionDataRefOptions {
  id: string;
}

/** @public */
export interface ExtensionDataRefFactory<T> {
  with(options: ExtensionDataRefOptions): ExtensionDataRef<T>;
}

/**
 * Creates a factory for an extension data ref. Call `.with({ id })` to finalize.
 *
 * @public
 */
export function createExtensionDataRef<T>(): ExtensionDataRefFactory<T> {
  return {
    with({ id }): ExtensionDataRef<T> {
      if (!id || typeof id !== 'string') {
        throw new Error('ExtensionDataRef requires a non-empty string id');
      }
      return Object.freeze({
        $$type: '@plugin-web/ExtensionDataRef',
        id,
        T: undefined as unknown as T,
      });
    },
  };
}

/** @public */
export function isExtensionDataRef(value: unknown): value is ExtensionDataRef<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { $$type?: string }).$$type === '@plugin-web/ExtensionDataRef'
  );
}
