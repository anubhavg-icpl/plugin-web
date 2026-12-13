import type { ExtensionDataRef } from './createExtensionDataRef';
import { isExtensionDataRef } from './createExtensionDataRef';

/**
 * Declares a slot on an extension where child extensions may attach, and the
 * data those children must provide.
 *
 * @public
 */
export interface ExtensionInput<
  TRefs extends Record<string, Array<ExtensionDataRef<unknown>>> = Record<
    string,
    Array<ExtensionDataRef<unknown>>
  >,
> {
  readonly $$type: '@plugin-web/ExtensionInput';
  readonly refs: TRefs;
  readonly config: Readonly<ExtensionInputConfig>;
}

/** @public */
export interface ExtensionInputConfig {
  /** Only a single child may attach to this input. */
  singleton?: boolean;
  /** The input accepts zero children. */
  optional?: boolean;
}

/** @public */
export type ExtensionInputValue<T> =
  T extends ExtensionInput<infer TRefs> ? ResolvedExtensionInputValues<TRefs>[keyof TRefs] : never;

/** @public */
export type ResolvedExtensionInputValues<
  TRefs extends Record<string, Array<ExtensionDataRef<unknown>>>,
> = {
  [K in keyof TRefs]: {
    [I in keyof TRefs[K]]: TRefs[K][I] extends ExtensionDataRef<infer V> ? V : never;
  };
};

/** @public */
export type ResolvedExtensionInputs<TInputs extends Record<string, ExtensionInput<any>>> = {
  [K in keyof TInputs]: TInputs[K]['config'] extends { singleton: true }
    ? ResolvedExtensionInputValues<TInputs[K]['refs']>[keyof TInputs[K]['refs']] | undefined
    : Array<ResolvedExtensionInputValues<TInputs[K]['refs']>[keyof TInputs[K]['refs']]>;
};

/**
 * Creates an extension input.
 *
 * @public
 */
export function createExtensionInput<
  TRefs extends Record<string, Array<ExtensionDataRef<unknown>>>,
>(
  refs: TRefs | TRefs[keyof TRefs],
  config: ExtensionInputConfig = {},
): ExtensionInput<TRefs> {
  const normalized = Array.isArray(refs)
    ? ({ default: refs as TRefs[keyof TRefs] } as unknown as TRefs)
    : (refs as TRefs);

  const entries = Object.entries(normalized);
  if (entries.length === 0) {
    throw new Error('Extension input must declare at least one data ref');
  }
  for (const [key, list] of entries) {
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error(`Extension input "${key}" must be a non-empty array of data refs`);
    }
    for (const ref of list) {
      if (!isExtensionDataRef(ref)) {
        throw new Error(`Extension input "${key}" contains a non ExtensionDataRef value`);
      }
    }
  }

  return Object.freeze({
    $$type: '@plugin-web/ExtensionInput',
    refs: normalized,
    config: Object.freeze({ ...config }),
  });
}
