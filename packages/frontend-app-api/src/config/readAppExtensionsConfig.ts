import type { ConfigReader } from '@plugin-web/frontend-plugin-api';

/**
 * Per-extension override declared under `app.extensions` in `app-config.json`.
 * Mirrors Backstage's declarative extension configuration.
 *
 * Example:
 * ```json
 * {
 *   "app": {
 *     "extensions": [
 *       { "welcome/page/home": { "config": { "title": "Start" } } },
 *       { "diagram-canvas/page/main": false }
 *     ]
 *   }
 * }
 * ```
 *
 * @public
 */
export interface ExtensionConfigOverride {
  readonly id: string;
  readonly disabled?: boolean;
  readonly attachTo?: { id: string; input: string };
  readonly config?: Record<string, unknown>;
}

/** @public */
export function readAppExtensionsConfig(config: ConfigReader): Map<string, ExtensionConfigOverride> {
  const result = new Map<string, ExtensionConfigOverride>();
  const raw = config.getOptional<unknown>('app.extensions');
  if (!raw) return result;

  // Support both Backstage's array-of-single-key-objects and a plain id->entry map.
  const entries: Array<[string, unknown]> = Array.isArray(raw)
    ? raw.flatMap(item =>
        item && typeof item === 'object' ? Object.entries(item as Record<string, unknown>) : [],
      )
    : typeof raw === 'object'
      ? Object.entries(raw as Record<string, unknown>)
      : [];

  for (const [id, val] of entries) {
    if (typeof val === 'boolean') {
      result.set(id, { id, disabled: !val });
    } else if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      result.set(id, {
        id,
        disabled: typeof obj.disabled === 'boolean' ? obj.disabled : undefined,
        attachTo:
          obj.attachTo && typeof obj.attachTo === 'object'
            ? (obj.attachTo as { id: string; input: string })
            : undefined,
        config:
          obj.config && typeof obj.config === 'object'
            ? (obj.config as Record<string, unknown>)
            : undefined,
      });
    }
  }
  return result;
}
