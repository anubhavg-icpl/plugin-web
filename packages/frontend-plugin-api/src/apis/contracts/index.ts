import { createApiRef } from '../createApiRef';
import type { ConfigReader } from '../../config/ConfigReader';

/**
 * Namespaced, async, client-side key/value storage. Default implementation is IndexedDB-backed.
 *
 * @public
 */
export interface StorageApi {
  /** Create or replace a namespaced bucket (e.g. a plugin id). */
  forBucket(bucket: string): StorageBucket;
}

/** @public */
export interface StorageBucket {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
  clear(): Promise<void>;
  /** Observe a key; returns an unsubscribe function. Fires immediately with the current value. */
  observe<T>(key: string, listener: (value: T | undefined) => void): () => void;
}

/** @public */
export const storageApiRef = createApiRef<StorageApi>({ id: 'plugin-web.storage', description: 'Client-side persistence' });

/**
 * Non-blocking user notifications (toasts).
 *
 * @public
 */
export interface NotificationApi {
  post(notification: Notification): void;
}

/** @public */
export interface Notification {
  title?: string;
  message: string;
  severity?: 'info' | 'success' | 'warning' | 'error';
  /** Auto-dismiss after ms. */
  duration?: number;
  action?: { label: string; onClick: () => void };
}

/** @public */
export const notificationApiRef = createApiRef<NotificationApi>({ id: 'plugin-web.notification', description: 'Toast notifications' });

/**
 * Lightweight, error-isolated pub/sub for cross-plugin communication without imports.
 *
 * @public
 */
export interface EventBusApi {
  on<T = unknown>(topic: string, handler: (payload: T) => void): () => void;
  emit<T = unknown>(topic: string, payload: T): void;
}

/** @public */
export const eventBusApiRef = createApiRef<EventBusApi>({ id: 'plugin-web.event-bus', description: 'Decoupled pub/sub' });

/**
 * Theme state for the running app.
 *
 * @public
 */
export interface ThemeApi {
  getMode(): 'light' | 'dark' | 'system';
  setMode(mode: 'light' | 'dark' | 'system'): void;
  resolved(): 'light' | 'dark';
  subscribe(listener: () => void): () => void;
}

/** @public */
export const themeApiRef = createApiRef<ThemeApi>({ id: 'plugin-web.theme', description: 'Light / dark theme state' });

/** Read-only view of `app-config` for plugins. @public */
export const configApiRef = createApiRef<ConfigReader>({ id: 'plugin-web.config', description: 'Read-only app configuration' });

/**
 * Plugin-agnostic client-side artifact record for decoupled cross-plugin sharing
 * (e.g. a diagram plugin publishes an artifact; a docs plugin embeds it without importing the diagram plugin).
 *
 * @public
 */
export interface ArtifactRecord<TData = unknown> {
  readonly id: string;
  readonly kind: string;
  readonly title: string;
  readonly summary?: string;
  readonly previewSvg?: string;
  readonly data: TData;
  readonly updatedAt: number;
}

/** @public */
export interface ArtifactCatalogApi {
  list(kind?: string): Promise<ArtifactRecord[]>;
  get<TData = unknown>(id: string): Promise<ArtifactRecord<TData> | undefined>;
  save<TData = unknown>(artifact: Omit<ArtifactRecord<TData>, 'updatedAt'>): Promise<ArtifactRecord<TData>>;
  remove(id: string): Promise<void>;
  subscribe(listener: () => void): () => void;
}

/** @public */
export const artifactCatalogApiRef = createApiRef<ArtifactCatalogApi>({
  id: 'plugin-web.artifact-catalog',
  description: 'Decoupled cross-plugin artifact catalog (diagrams, snippets, widgets)',
});

/** Read-only view of an instantiated node in the AppTree. @public */
export interface AppTreeNodeInfo {
  readonly id: string;
  readonly spec: {
    readonly id: string;
    readonly pluginId: string;
    readonly disabled: boolean;
    readonly attachTo: { id: string; input: string };
  };
  readonly attachments: ReadonlyMap<string, readonly AppTreeNodeInfo[]>;
  readonly error?: Error;
  toString(): string;
}

/** Read-only view of the resolved extension tree exposed via DI. @public */
export interface AppTreeInfo {
  readonly root: AppTreeNodeInfo;
  readonly nodes: ReadonlyMap<string, AppTreeNodeInfo>;
  readonly orphans: readonly AppTreeNodeInfo[];
  readonly errors: ReadonlyArray<{ nodeId: string; error: Error }>;
  find(id: string): AppTreeNodeInfo | undefined;
}

/** @public */
export interface AppTreeApi {
  readonly tree: AppTreeInfo;
  readonly plugins: readonly import('../../wiring/createFrontendPlugin').FrontendPlugin[];
  readonly routePaths: ReadonlyArray<{
    extensionId: string;
    pluginId: string;
    path: string;
    title: string;
  }>;
  readonly apiIds: readonly string[];
}

/** @public */
export const appTreeApiRef = createApiRef<AppTreeApi>({
  id: 'plugin-web.app-tree',
  description: 'Introspect the live resolved extension tree, routes, and registered APIs',
});

/** Metadata for a dynamically loaded browser ES-module plugin (zero backend / no rebuild). @public */
export interface RuntimePluginEntry {
  readonly id: string;
  readonly sourceType: 'url' | 'code';
  readonly source: string;
  readonly enabled: boolean;
  readonly installedAt: number;
  readonly error?: string;
}

/** Contract for installing, toggling, and removing runtime browser ESM plugins. @public */
export interface RuntimePluginApi {
  list(): Promise<RuntimePluginEntry[]>;
  installFromCode(code: string): Promise<RuntimePluginEntry>;
  installFromUrl(url: string): Promise<RuntimePluginEntry>;
  toggle(id: string): Promise<RuntimePluginEntry | undefined>;
  uninstall(id: string): Promise<void>;
  subscribe(listener: () => void): () => void;
}

/** @public */
export const runtimePluginApiRef = createApiRef<RuntimePluginApi>({
  id: 'plugin-web.runtime-plugins',
  description: 'Load and manage external browser ESM plugins at runtime without rebuilding',
});
