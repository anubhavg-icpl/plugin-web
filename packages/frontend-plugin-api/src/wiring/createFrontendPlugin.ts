import type { AnyExtensionDefinition } from './createExtension';
import { resolveExtensionId } from './createExtension';

/** @public */
export interface FrontendPlugin {
  readonly $$type: '@plugin-web/FrontendPlugin';
  readonly id: string;
  readonly extensions: readonly AnyExtensionDefinition[];
}

/** @public */
export interface CreateFrontendPluginOptions {
  id: string;
  extensions: readonly AnyExtensionDefinition[];
}

const ID_PATTERN = /^[a-z0-9][a-z0-9-_]*$/i;

/**
 * Bundles extensions under a plugin identity. Every extension id is namespaced as
 * `<pluginId>/...` so plugins can never collide.
 *
 * @public */
export function createFrontendPlugin(options: CreateFrontendPluginOptions): FrontendPlugin {
  const { id, extensions } = options;
  if (!ID_PATTERN.test(id)) {
    throw new Error(`Plugin id "${id}" is invalid. Use letters, digits, "-" or "_".`);
  }
  if (!Array.isArray(extensions) || extensions.length === 0) {
    throw new Error(`Plugin "${id}" must declare at least one extension`);
  }

  const seen = new Set<string>();
  const namespaced = extensions.map(ext => {
    if (ext.$$type !== '@plugin-web/ExtensionDefinition') {
      throw new Error(`Plugin "${id}" received a non-extension value`);
    }
    const baseId = ext.id ?? resolveExtensionId(ext);
    const fullId = baseId.startsWith(`${id}/`) ? baseId : `${id}/${baseId}`;
    if (seen.has(fullId)) {
      throw new Error(`Plugin "${id}" declares duplicate extension id "${fullId}"`);
    }
    seen.add(fullId);
    return Object.freeze({ ...ext, id: fullId });
  });

  return Object.freeze({
    $$type: '@plugin-web/FrontendPlugin',
    id,
    extensions: namespaced,
  });
}
