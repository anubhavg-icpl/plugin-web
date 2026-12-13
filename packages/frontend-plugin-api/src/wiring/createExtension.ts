import type { ExtensionDataRef } from './createExtensionDataRef';
import type { ExtensionInput } from './createExtensionInput';

/** @public */
export interface ExtensionDataValue<T = unknown> {
  readonly id: string;
  readonly value: T;
}

/** @public */
export interface ExtensionDataContainer {
  get<T>(ref: ExtensionDataRef<T>): T | undefined;
  has(ref: ExtensionDataRef<unknown>): boolean;
  entries(): IterableIterator<[string, unknown]>;
  toArray(): ExtensionDataValue[];
}

/** @public */
export function createExtensionDataContainer(
  values: Iterable<ExtensionDataValue>,
): ExtensionDataContainer {
  const map = new Map<string, unknown>();
  for (const item of values) {
    map.set(item.id, item.value);
  }
  return {
    get<T>(ref: ExtensionDataRef<T>): T | undefined {
      return map.get(ref.id) as T | undefined;
    },
    has(ref: ExtensionDataRef<unknown>): boolean {
      return map.has(ref.id);
    },
    entries(): IterableIterator<[string, unknown]> {
      return map.entries();
    },
    toArray(): ExtensionDataValue[] {
      return Array.from(map.entries(), ([id, value]) => ({ id, value }));
    },
  };
}

/** @public */
export function dataValue<T>(ref: ExtensionDataRef<T>, value: T): ExtensionDataValue<T> {
  return { id: ref.id, value };
}

/** @public */
export interface ExtensionAttachTo {
  readonly id: string;
  readonly input: string;
}

/** @public */
export type AnyExtensionDefinition = ExtensionDefinition<any, any>;

/** @public */
export interface ExtensionFactoryContext<
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
> {
  readonly node: { id: string; spec: AnyExtensionDefinition };
  readonly config: TConfig;
  readonly inputs: Record<keyof TInputs, ExtensionDataContainer[]>;
  readonly apis: import('../apis/createApiRef').ApiHolder;
}

/** @public */
export interface ExtensionDefinition<
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
> {
  readonly $$type: '@plugin-web/ExtensionDefinition';
  readonly kind?: string;
  readonly namespace?: string;
  readonly name?: string;
  readonly id?: string;
  readonly attachTo: ExtensionAttachTo;
  readonly disabled?: boolean;
  readonly inputs?: TInputs;
  readonly output: ReadonlyArray<ExtensionDataRef<unknown>>;
  readonly defaultConfig?: TConfig;
  readonly factory: (
    ctx: ExtensionFactoryContext<TConfig, TInputs>,
  ) => Iterable<ExtensionDataValue>;
}

/** @public */
export interface CreateExtensionOptions<
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
> {
  kind?: string;
  namespace?: string;
  name?: string;
  id?: string;
  attachTo: ExtensionAttachTo;
  disabled?: boolean;
  inputs?: TInputs;
  output: ReadonlyArray<ExtensionDataRef<unknown>>;
  defaultConfig?: TConfig;
  factory: (ctx: ExtensionFactoryContext<TConfig, TInputs>) => Iterable<ExtensionDataValue>;
}

/**
 * Low-level extension creator. Prefer blueprints (`PageBlueprint`, `ApiBlueprint`, …)
 * for standard extension kinds.
 *
 * @public
 */
export function createExtension<
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
>(options: CreateExtensionOptions<TConfig, TInputs>): ExtensionDefinition<TConfig, TInputs> {
  if (!options.attachTo?.id || !options.attachTo?.input) {
    throw new Error('createExtension requires attachTo: { id, input }');
  }
  return Object.freeze({
    $$type: '@plugin-web/ExtensionDefinition',
    ...options,
  });
}

/** @public */
export function resolveExtensionId(
  def: Pick<ExtensionDefinition, 'id' | 'kind' | 'namespace' | 'name'>,
  fallbackNamespace?: string,
): string {
  if (def.id) return def.id;
  const ns = def.namespace ?? fallbackNamespace;
  const parts = [def.kind, ns, def.name].filter(Boolean);
  if (parts.length === 0) {
    throw new Error('Extension must specify an id or at least one of kind/namespace/name');
  }
  if (def.kind && ns) {
    return def.name ? `${def.kind}:${ns}/${def.name}` : `${def.kind}:${ns}`;
  }
  return parts.join('/');
}
