import * as React from 'react';
import * as sdk from '@plugin-web/frontend-plugin-api';
import type {
  FrontendPlugin,
  RuntimePluginApi,
  RuntimePluginEntry,
  StorageApi,
  StorageBucket,
} from '@plugin-web/frontend-plugin-api';

/** Global runtime bridge exposed to external browser ESM plugins (no bundler required). @public */
export interface PluginWebRuntimeBridge {
  readonly React: typeof React;
  readonly sdk: typeof sdk;
  readonly ui: Record<string, unknown>;
}

declare global {
  var __PLUGIN_WEB_RUNTIME__: PluginWebRuntimeBridge | undefined;
}

/**
 * Exposes React, the public `@plugin-web/frontend-plugin-api` SDK, and optional UI kit
 * components on `globalThis.__PLUGIN_WEB_RUNTIME__` so runtime browser ESM plugins can
 * author real React + Blueprint plugins without any build step.
 *
 * @public
 */
export function installRuntimeBridge(options: { ui?: Record<string, unknown> } = {}): PluginWebRuntimeBridge {
  const bridge: PluginWebRuntimeBridge = Object.freeze({
    React,
    sdk,
    ui: Object.freeze({ ...(options.ui ?? {}) }),
  });
  globalThis.__PLUGIN_WEB_RUNTIME__ = bridge;
  return bridge;
}

/**
 * Validates that a dynamically imported ES module exports a well-formed `FrontendPlugin`.
 *
 * @public
 */
export function validateRuntimePlugin(mod: unknown): FrontendPlugin {
  if (!mod || typeof mod !== 'object') {
    throw new Error('Runtime plugin module must export a FrontendPlugin object');
  }
  const obj = mod as Record<string, unknown>;
  const candidate =
    obj.default ??
    obj.plugin ??
    Object.values(obj).find(
      (v) => typeof v === 'object' && v !== null && (v as { $$type?: string }).$$type === '@plugin-web/FrontendPlugin',
    ) ??
    obj;

  if (
    !candidate ||
    typeof candidate !== 'object' ||
    (candidate as { $$type?: string }).$$type !== '@plugin-web/FrontendPlugin'
  ) {
    throw new Error(
      'Runtime plugin must export a FrontendPlugin created with createFrontendPlugin()',
    );
  }

  const plugin = candidate as FrontendPlugin;
  if (!plugin.id || typeof plugin.id !== 'string') {
    throw new Error('Runtime plugin is missing a valid string id');
  }
  if (!Array.isArray(plugin.extensions) || plugin.extensions.length === 0) {
    throw new Error(`Runtime plugin "${plugin.id}" must declare at least one extension`);
  }
  for (const ext of plugin.extensions) {
    if (!ext || ext.$$type !== '@plugin-web/ExtensionDefinition' || !ext.attachTo?.id || !ext.attachTo?.input) {
      throw new Error(`Runtime plugin "${plugin.id}" contains an invalid extension definition`);
    }
  }
  return plugin;
}

/**
 * Dynamically imports a browser ES module plugin from an HTTP(S) or relative URL.
 *
 * @public
 */
export async function loadRuntimePluginFromUrl(url: string): Promise<FrontendPlugin> {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error('Plugin URL cannot be empty');
  }
  if (!/^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(trimmed)) {
    throw new Error('Plugin URL must use https://, http://, or a relative path');
  }
  const mod = await import(/* @vite-ignore */ trimmed);
  return validateRuntimePlugin(mod);
}

/**
 * Dynamically imports a browser ES module plugin from an inline JavaScript source string
 * via Blob URL (or `data:` URL fallback in Node/jsdom tests).
 *
 * @public
 */
export async function loadRuntimePluginFromCode(code: string): Promise<FrontendPlugin> {
  if (!code || !code.trim()) {
    throw new Error('Plugin code cannot be empty');
  }

  const isSimulatedDom =
    typeof navigator !== 'undefined' && /(jsdom|happydom)/i.test(navigator.userAgent ?? '');

  if (
    !isSimulatedDom &&
    typeof Blob !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    const blob = new Blob([code], { type: 'text/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    try {
      const mod = await import(/* @vite-ignore */ blobUrl);
      return validateRuntimePlugin(mod);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  // Web-standard UTF-8 -> base64 data URL (works in jsdom, Bun, and browsers)
  const bytes = new TextEncoder().encode(code);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const base64 = btoa(binary);
  const dataUrl = `data:text/javascript;base64,${base64}`;
  const mod = await import(/* @vite-ignore */ dataUrl);
  return validateRuntimePlugin(mod);
}

const ENTRIES_KEY = 'entries';

/**
 * StorageApi-backed RuntimePluginApi supporting live hot-loading, error-isolated boot
 * restoration, toggling, and uninstallation of browser ESM plugins without rebuilding.
 *
 * @public
 */
export class DefaultRuntimePluginApi implements RuntimePluginApi {
  private readonly bucket: StorageBucket;
  private readonly loaded = new Map<string, FrontendPlugin>();
  private readonly listeners = new Set<() => void>();

  constructor(
    storage: StorageApi,
    private readonly reservedIds: ReadonlySet<string> = new Set(),
  ) {
    this.bucket = storage.forBucket('runtime-plugins');
  }

  private async readEntries(): Promise<RuntimePluginEntry[]> {
    const raw = await this.bucket.get<RuntimePluginEntry[]>(ENTRIES_KEY);
    return Array.isArray(raw) ? raw : [];
  }

  private async writeEntries(entries: RuntimePluginEntry[]): Promise<void> {
    await this.bucket.set(ENTRIES_KEY, entries);
    for (const l of this.listeners) {
      try {
        l();
      } catch {
        // isolate subscriber errors
      }
    }
  }

  /** Restores all persisted enabled runtime plugins on startup (isolating per-plugin failures). */
  async restoreAll(): Promise<FrontendPlugin[]> {
    const entries = await this.readEntries();
    let changed = false;
    const updated: RuntimePluginEntry[] = [];

    for (const entry of entries) {
      if (!entry.enabled) {
        this.loaded.delete(entry.id);
        updated.push(entry);
        continue;
      }
      try {
        const plugin =
          entry.sourceType === 'url'
            ? await loadRuntimePluginFromUrl(entry.source)
            : await loadRuntimePluginFromCode(entry.source);
        this.loaded.set(plugin.id, plugin);
        if (entry.error) {
          updated.push({ ...entry, error: undefined });
          changed = true;
        } else {
          updated.push(entry);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.loaded.delete(entry.id);
        updated.push({ ...entry, error: msg });
        changed = true;
      }
    }

    if (changed) {
      await this.bucket.set(ENTRIES_KEY, updated);
    }
    return this.getLoadedPlugins();
  }

  /** Returns currently loaded & enabled runtime `FrontendPlugin` instances. */
  getLoadedPlugins(): FrontendPlugin[] {
    return Array.from(this.loaded.values());
  }

  async list(): Promise<RuntimePluginEntry[]> {
    return this.readEntries();
  }

  async installFromCode(code: string): Promise<RuntimePluginEntry> {
    const plugin = await loadRuntimePluginFromCode(code);
    return this.upsertPlugin(plugin, 'code', code);
  }

  async installFromUrl(url: string): Promise<RuntimePluginEntry> {
    const plugin = await loadRuntimePluginFromUrl(url);
    return this.upsertPlugin(plugin, 'url', url.trim());
  }

  private async upsertPlugin(
    plugin: FrontendPlugin,
    sourceType: 'url' | 'code',
    source: string,
  ): Promise<RuntimePluginEntry> {
    if (this.reservedIds.has(plugin.id)) {
      throw new Error(`Plugin id "${plugin.id}" conflicts with a built-in workspace plugin`);
    }
    this.loaded.set(plugin.id, plugin);
    const entry: RuntimePluginEntry = {
      id: plugin.id,
      sourceType,
      source,
      enabled: true,
      installedAt: Date.now(),
    };
    const entries = (await this.readEntries()).filter((e) => e.id !== plugin.id);
    entries.push(entry);
    await this.writeEntries(entries);
    return entry;
  }

  async toggle(id: string): Promise<RuntimePluginEntry | undefined> {
    const entries = await this.readEntries();
    const target = entries.find((e) => e.id === id);
    if (!target) return undefined;

    const nextEnabled = !target.enabled;
    let nextEntry: RuntimePluginEntry = { ...target, enabled: nextEnabled, error: undefined };

    if (nextEnabled) {
      try {
        const plugin =
          target.sourceType === 'url'
            ? await loadRuntimePluginFromUrl(target.source)
            : await loadRuntimePluginFromCode(target.source);
        this.loaded.set(plugin.id, plugin);
      } catch (err) {
        nextEntry = {
          ...target,
          enabled: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    } else {
      this.loaded.delete(id);
    }

    await this.writeEntries(entries.map((e) => (e.id === id ? nextEntry : e)));
    return nextEntry;
  }

  async uninstall(id: string): Promise<void> {
    this.loaded.delete(id);
    const entries = (await this.readEntries()).filter((e) => e.id !== id);
    await this.writeEntries(entries);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
