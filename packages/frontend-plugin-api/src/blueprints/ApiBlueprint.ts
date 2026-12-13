import { createExtensionBlueprint } from '../wiring/createExtensionBlueprint';
import { coreExtensionData } from '../wiring/coreExtensionData';
import type { AnyApiFactory } from '../apis/createApiRef';

/** @public */
export interface ApiBlueprintParams {
  factory: AnyApiFactory;
}

/**
 * Registers a service implementation. Attach point: `app/root` → `apis`.
 * Other plugins consume it through its `ApiRef` via `useApi`.
 *
 * @public */
export const ApiBlueprint = createExtensionBlueprint<ApiBlueprintParams, Record<string, never>, Record<string, never>>({
  kind: 'api',
  attachTo: { id: 'app/root', input: 'apis' },
  output: [coreExtensionData.apiFactory],
  factory(params) {
    return [{ id: coreExtensionData.apiFactory.id, value: params.factory }];
  },
});
