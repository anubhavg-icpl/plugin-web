import {
  createExtensionDataContainer,
  coreExtensionData,
  resolveExtensionId,
  type ApiHolder,
  type ExtensionDataContainer,
  type AnyExtensionDefinition,
  type FrontendPlugin,
  type ConfigReader,
} from '@plugin-web/frontend-plugin-api';
import { readAppExtensionsConfig } from '../config/readAppExtensionsConfig';

/** @public */
export interface AppNodeSpec {
  readonly id: string;
  readonly pluginId: string;
  readonly attachTo: { id: string; input: string };
  readonly disabled: boolean;
  readonly config: Record<string, unknown>;
  readonly extension: AnyExtensionDefinition;
}

/** @public */
export interface AppNode {
  readonly id: string;
  readonly spec: AppNodeSpec;
  readonly parent?: AppNode;
  readonly attachments: ReadonlyMap<string, AppNode[]>;
  readonly data?: ExtensionDataContainer;
  readonly error?: Error;
  toJSON(): unknown;
  toString(): string;
}

/** @public */
export interface AppTree {
  readonly root: AppNode;
  readonly nodes: ReadonlyMap<string, AppNode>;
  readonly orphans: readonly AppNode[];
  readonly errors: ReadonlyArray<{ nodeId: string; error: Error }>;
  find(id: string): AppNode | undefined;
  /** Convenience: read every instantiated child attached to `parentId`'s `input`. */
  getInputData(parentId: string, input: string): ExtensionDataContainer[];
}

class MutableAppNode implements AppNode {
  readonly id: string;
  readonly spec: AppNodeSpec;
  parent?: MutableAppNode;
  readonly attachments = new Map<string, MutableAppNode[]>();
  data?: ExtensionDataContainer;
  error?: Error;

  constructor(spec: AppNodeSpec) {
    this.id = spec.id;
    this.spec = spec;
  }

  attach(input: string, child: MutableAppNode) {
    child.parent = this;
    const list = this.attachments.get(input) ?? [];
    list.push(child);
    this.attachments.set(input, list);
  }

  toJSON(): Record<string, unknown> {
    const out = this.data ? this.data.toArray().map(d => d.id) : undefined;
    const attachments: Record<string, unknown> = Object.fromEntries(
      Array.from(this.attachments.entries(), ([k, v]) => [k, v.map((c): Record<string, unknown> => c.toJSON())]),
    );
    return {
      id: this.id,
      pluginId: this.spec.pluginId,
      disabled: this.spec.disabled,
      output: out,
      error: this.error?.message,
      attachments: this.attachments.size > 0 ? attachments : undefined,
    };
  }

  toString(): string {
    const out = this.data ? ` out=[${this.data.toArray().map(d => d.id).join(', ')}]` : '';
    const err = this.error ? ` err="${this.error.message}"` : '';
    if (this.attachments.size === 0) return `<${this.id}${out}${err} />`;
    const body = Array.from(this.attachments.entries()).map(([input, list]) =>
      [`  ${input} [`, ...list.map(c => c.toString().replace(/^/gm, '    ')), `  ]`].join('\n'),
    );
    return [`<${this.id}${out}${err}>`, ...body, `</${this.id}>`].join('\n');
  }
}

/** Root extension id that all top-level blueprints attach to. @public */
export const APP_ROOT_ID = 'app/root';

/**
 * Resolves plugins + `app-config` into a wired, instantiated `AppTree`.
 *
 * Resolution order:
 * 1. Collect extension specs from plugins; apply `app.extensions` config overrides.
 * 2. Wire parent → child edges by `attachTo` (unattached nodes become `orphans`).
 * 3. First instantiate API extensions (`app/root` → `apis`) and register them into `onApiFactory`.
 * 4. Instantiate remaining nodes bottom-up so parent factories receive their children's inputs.
 *    Per-node failures are recorded on `node.error` and `tree.errors` without aborting siblings.
 *
 * @public
 */
export function resolveAppTree(options: {
  plugins: readonly FrontendPlugin[];
  config: ConfigReader;
  apis: ApiHolder;
  onApiFactory?: (factory: import('@plugin-web/frontend-plugin-api').AnyApiFactory) => void;
}): AppTree {
  const overrides = readAppExtensionsConfig(options.config);
  const disabledPlugins = new Set(options.config.getOptionalStringArray('app.disabledPlugins') ?? []);

  const rootSpec: AppNodeSpec = {
    id: APP_ROOT_ID,
    pluginId: 'app',
    attachTo: { id: '', input: '' },
    disabled: false,
    config: {},
    extension: {
      $$type: '@plugin-web/ExtensionDefinition',
      id: APP_ROOT_ID,
      attachTo: { id: '', input: '' },
      output: [],
      factory: () => [],
    },
  };

  const nodes = new Map<string, MutableAppNode>();
  const root = new MutableAppNode(rootSpec);
  nodes.set(APP_ROOT_ID, root);

  const specs: AppNodeSpec[] = [];
  for (const plugin of options.plugins) {
    const pluginDisabled = disabledPlugins.has(plugin.id);
    for (const ext of plugin.extensions) {
      const id = ext.id ?? resolveExtensionId(ext, plugin.id);
      if (nodes.has(id)) {
        throw new Error(`Duplicate extension id "${id}" across plugins`);
      }
      const override = overrides.get(id);
      const disabled = pluginDisabled || override?.disabled || Boolean(ext.disabled);
      const spec: AppNodeSpec = {
        id,
        pluginId: plugin.id,
        attachTo: override?.attachTo ?? ext.attachTo,
        disabled,
        config: { ...(ext.defaultConfig ?? {}), ...(override?.config ?? {}) },
        extension: ext,
      };
      specs.push(spec);
      nodes.set(id, new MutableAppNode(spec));
    }
  }

  const orphans: MutableAppNode[] = [];
  for (const spec of specs) {
    if (spec.disabled) continue;
    const node = nodes.get(spec.id)!;
    const parent = nodes.get(spec.attachTo.id);
    if (!parent || parent.spec.disabled) {
      orphans.push(node);
      continue;
    }
    parent.attach(spec.attachTo.input, node);
  }

  const errors: Array<{ nodeId: string; error: Error }> = [];

  const instantiate = (node: MutableAppNode) => {
    if (node.spec.disabled || node.data || node.error) return;

    // Instantiate children first so inputs are ready.
    const inputs: Record<string, ExtensionDataContainer[]> = {};
    for (const [inputName, children] of node.attachments.entries()) {
      const containers: ExtensionDataContainer[] = [];
      for (const child of children) {
        instantiate(child);
        if (child.data) containers.push(child.data);
      }
      inputs[inputName] = containers;
    }

    try {
      const values = node.spec.extension.factory({
        node: { id: node.id, spec: node.spec.extension },
        config: node.spec.config,
        inputs,
        apis: options.apis,
      });
      node.data = createExtensionDataContainer(values);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      node.error = error;
      errors.push({ nodeId: node.id, error });
    }
  };

  // Pass 1: API extensions first, so every other extension's factory sees plugin-provided APIs.
  for (const apiNode of root.attachments.get('apis') ?? []) {
    instantiate(apiNode);
    const factory = apiNode.data?.get(coreExtensionData.apiFactory);
    if (factory && options.onApiFactory) {
      options.onApiFactory(factory);
    }
  }

  // Pass 2: Everything else.
  instantiate(root);

  return {
    root,
    nodes,
    orphans,
    errors,
    find: (id) => nodes.get(id),
    getInputData(parentId, input) {
      const parent = nodes.get(parentId);
      const list = parent?.attachments.get(input) ?? [];
      return list.map(n => n.data).filter((d): d is ExtensionDataContainer => Boolean(d));
    },
  };
}
