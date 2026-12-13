import type { RenderResult } from '@testing-library/react';
import {
  coreExtensionData,
  createFrontendPlugin,
  type AnyApiFactory,
  type AnyExtensionDefinition,
  type ExtensionDataRef,
} from '@plugin-web/frontend-plugin-api';
import { createPluginTestHarness, type PluginTestHarness } from './createPluginTestHarness';

/** @public */
export interface ExtensionTester {
  readonly harness: PluginTestHarness;
  readonly nodeId: string;
  /** Read a typed output value produced by the extension. */
  get<T>(ref: ExtensionDataRef<T>): T;
  /** Read an optional output value produced by the extension. */
  query<T>(ref: ExtensionDataRef<T>): T | undefined;
  /** Render the extension's `coreExtensionData.reactElement` inside the harness context. */
  render(initialPath?: string): RenderResult;
}

/** @public */
export interface CreateExtensionTesterOptions {
  apis?: readonly AnyApiFactory[];
  config?: Record<string, unknown>;
}

/**
 * Unit-tests a single extension in complete isolation (Backstage `createExtensionTester` style).
 *
 * @public
 */
export function createExtensionTester(
  extension: AnyExtensionDefinition,
  options: CreateExtensionTesterOptions = {},
): ExtensionTester {
  const plugin = createFrontendPlugin({
    id: 'test-subject',
    extensions: [extension],
  });

  const nodeId = plugin.extensions[0]!.id!;
  const appConfig = options.config
    ? { app: { extensions: [{ [nodeId]: { config: options.config } }] } }
    : undefined;

  const harness = createPluginTestHarness({
    plugins: [plugin],
    apis: options.apis,
    config: appConfig,
  });

  const node = harness.tree.find(nodeId);
  if (!node) {
    throw new Error(`Extension "${nodeId}" was not found in the resolved test tree`);
  }
  if (node.error) {
    throw node.error;
  }

  return {
    harness,
    nodeId,
    get<T>(ref: ExtensionDataRef<T>): T {
      const value = node.data?.get(ref);
      if (value === undefined) {
        throw new Error(`Extension "${nodeId}" did not output data ref "${ref.id}"`);
      }
      return value;
    },
    query<T>(ref: ExtensionDataRef<T>): T | undefined {
      return node.data?.get(ref);
    },
    render(initialPath = '/'): RenderResult {
      const el = node.data?.get(coreExtensionData.reactElement);
      if (el === undefined) {
        throw new Error(`Extension "${nodeId}" does not output core.reactElement`);
      }
      return harness.renderElement(el, initialPath);
    },
  };
}
