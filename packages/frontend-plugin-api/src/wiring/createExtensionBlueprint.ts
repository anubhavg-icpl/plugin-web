import type { ExtensionDataRef } from './createExtensionDataRef';
import type { ExtensionInput } from './createExtensionInput';
import {
  createExtension,
  type ExtensionAttachTo,
  type ExtensionDataValue,
  type ExtensionDefinition,
  type ExtensionFactoryContext,
} from './createExtension';

/** @public */
export interface ExtensionBlueprintOptions<
  TParams,
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
> {
  readonly kind: string;
  readonly attachTo: ExtensionAttachTo;
  readonly disabled?: boolean;
  readonly inputs?: TInputs;
  readonly output: ReadonlyArray<ExtensionDataRef<unknown>>;
  readonly defaultConfig?: TConfig;
  readonly factory: (
    params: TParams,
    ctx: ExtensionFactoryContext<TConfig, TInputs>,
  ) => Iterable<ExtensionDataValue>;
}

/** @public */
export interface MakeBlueprintExtensionOptions<TParams, TConfig> {
  namespace?: string;
  name?: string;
  id?: string;
  attachTo?: ExtensionAttachTo;
  disabled?: boolean;
  config?: TConfig;
  params: TParams;
}

/** @public */
export interface ExtensionBlueprint<
  TParams,
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
> {
  readonly $$type: '@plugin-web/ExtensionBlueprint';
  readonly kind: string;
  make(options: MakeBlueprintExtensionOptions<TParams, TConfig>): ExtensionDefinition<TConfig, TInputs>;
}

/**
 * Defines a reusable blueprint for a kind of extension (Backstage-style).
 * Plugins call `Blueprint.make({ name, params })`.
 *
 * @public
 */
export function createExtensionBlueprint<
  TParams,
  TConfig = Record<string, unknown>,
  TInputs extends Record<string, ExtensionInput<any>> = Record<string, ExtensionInput<any>>,
>(
  blueprint: ExtensionBlueprintOptions<TParams, TConfig, TInputs>,
): ExtensionBlueprint<TParams, TConfig, TInputs> {
  return Object.freeze({
    $$type: '@plugin-web/ExtensionBlueprint',
    kind: blueprint.kind,
    make(options: MakeBlueprintExtensionOptions<TParams, TConfig>) {
      return createExtension<TConfig, TInputs>({
        kind: blueprint.kind,
        namespace: options.namespace,
        name: options.name,
        id: options.id,
        attachTo: options.attachTo ?? blueprint.attachTo,
        disabled: options.disabled ?? blueprint.disabled,
        inputs: blueprint.inputs,
        output: blueprint.output,
        defaultConfig: {
          ...(blueprint.defaultConfig ?? ({} as TConfig)),
          ...(options.config ?? ({} as TConfig)),
        },
        factory: (ctx) => blueprint.factory(options.params, ctx),
      });
    },
  });
}
