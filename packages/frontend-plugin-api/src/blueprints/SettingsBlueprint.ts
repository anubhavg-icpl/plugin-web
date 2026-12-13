import type { ReactElement } from 'react';
import { createExtensionBlueprint } from '../wiring/createExtensionBlueprint';
import { coreExtensionData } from '../wiring/coreExtensionData';

/** @public */
export interface SettingsBlueprintParams {
  title: string;
  element: ReactElement;
  order?: number;
}

/**
 * Contributes a section to the app's Settings surface. Attach point: `app/root` → `settings`.
 *
 * @public */
export const SettingsBlueprint = createExtensionBlueprint<
  SettingsBlueprintParams,
  Record<string, never>,
  Record<string, never>
>({
  kind: 'settings',
  attachTo: { id: 'app/root', input: 'settings' },
  output: [coreExtensionData.title, coreExtensionData.reactElement, coreExtensionData.order],
  factory(params, ctx) {
    return [
      { id: coreExtensionData.title.id, value: params.title },
      { id: coreExtensionData.reactElement.id, value: params.element },
      { id: coreExtensionData.order.id, value: params.order ?? 100 },
    ];
  },
});
