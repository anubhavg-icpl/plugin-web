import {
  createApiFactory,
  storageApiRef,
  notificationApiRef,
  eventBusApiRef,
  themeApiRef,
  configApiRef,
  artifactCatalogApiRef,
  runtimePluginApiRef,
  type StorageApi,
  type StorageBucket,
  type NotificationApi,
  type Notification,
  type EventBusApi,
  type ThemeApi,
  type ConfigReader,
  type ArtifactRecord,
  type ArtifactCatalogApi,
  type AnyApiFactory,
} from '@plugin-web/frontend-plugin-api';

import { DefaultRuntimePluginApi } from '../runtime/runtimePluginLoader';

/** In-memory StorageApi (used in tests and as fallback when Web Storage is restricted). @public */
export class MemoryStorageApi implements StorageApi {
  private readonly buckets = new Map<string, Map<string, unknown>>();
  private readonly listeners = new Map<string, Map<string, Set<(v: unknown) => void>>>();

  forBucket(bucket: string): StorageBucket {
    if (!this.buckets.has(bucket)) this.buckets.set(bucket, new Map());
    if (!this.listeners.has(bucket)) this.listeners.set(bucket, new Map());
    const store = this.buckets.get(bucket)!;
    const bucketListeners = this.listeners.get(bucket)!;

    const notify = (key: string, value: unknown) => {
      for (const fn of bucketListeners.get(key) ?? []) {
        try {
          fn(value);
        } catch {
          // isolate subscriber failures
        }
      }
    };

    return {
      async get<T>(key: string) {
        return store.get(key) as T | undefined;
      },
      async set<T>(key: string, value: T) {
        store.set(key, value);
        notify(key, value);
      },
      async delete(key: string) {
        store.delete(key);
        notify(key, undefined);
      },
      async keys() {
        return Array.from(store.keys());
      },
      async clear() {
        const ks = Array.from(store.keys());
        store.clear();
        for (const k of ks) notify(k, undefined);
      },
      observe<T>(key: string, listener: (value: T | undefined) => void) {
        if (!bucketListeners.has(key)) bucketListeners.set(key, new Set());
        const set = bucketListeners.get(key)!;
        set.add(listener as (v: unknown) => void);
        listener(store.get(key) as T | undefined);
        return () => {
          set.delete(listener as (v: unknown) => void);
        };
      },
    };
  }
}

/**
 * Browser-persisted StorageApi backed by localStorage (with graceful memory fallback).
 * Namespaced under `plugin-web:<bucket>:<key>` so plugins can't collide.
 *
 * @public
 */
export class BrowserStorageApi implements StorageApi {
  private readonly listeners = new Map<string, Set<(v: unknown) => void>>();
  private readonly fallback = new MemoryStorageApi();
  private readonly hasLocalStorage: boolean;

  constructor(private readonly prefix = 'plugin-web') {
    this.hasLocalStorage = probeLocalStorage();
  }

  forBucket(bucket: string): StorageBucket {
    if (!this.hasLocalStorage) return this.fallback.forBucket(bucket);
    const allListeners = this.listeners;
    const fullPrefix = `${this.prefix}:${bucket}:`;
    const fullKey = (k: string) => `${fullPrefix}${k}`;

    const notify = (key: string, value: unknown) => {
      for (const fn of allListeners.get(fullKey(key)) ?? []) {
        try {
          fn(value);
        } catch {
          // isolate subscriber failures
        }
      }
    };

    const readSync = <T,>(key: string): T | undefined => {
      try {
        const raw = globalThis.localStorage.getItem(fullKey(key));
        return raw === null ? undefined : (JSON.parse(raw) as T);
      } catch {
        return undefined;
      }
    };

    return {
      async get<T>(key: string) {
        return readSync<T>(key);
      },
      async set<T>(key: string, value: T) {
        globalThis.localStorage.setItem(fullKey(key), JSON.stringify(value));
        notify(key, value);
      },
      async delete(key: string) {
        globalThis.localStorage.removeItem(fullKey(key));
        notify(key, undefined);
      },
      async keys() {
        const out: string[] = [];
        for (let i = 0; i < globalThis.localStorage.length; i++) {
          const k = globalThis.localStorage.key(i);
          if (k?.startsWith(fullPrefix)) out.push(k.slice(fullPrefix.length));
        }
        return out;
      },
      async clear() {
        const ks = await this.keys();
        for (const k of ks) {
          globalThis.localStorage.removeItem(fullKey(k));
          notify(k, undefined);
        }
      },
      observe<T>(key: string, listener: (value: T | undefined) => void) {
        const fk = fullKey(key);
        if (!allListeners.has(fk)) allListeners.set(fk, new Set());
        const set = allListeners.get(fk)!;
        set.add(listener as (v: unknown) => void);
        listener(readSync<T>(key));
        return () => {
          set.delete(listener as (v: unknown) => void);
        };
      },
    };
  }
}

function probeLocalStorage(): boolean {
  try {
    if (typeof globalThis.localStorage === 'undefined') return false;
    const probe = '__plugin_web_probe__';
    globalThis.localStorage.setItem(probe, '1');
    globalThis.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/** @public */
export interface NotificationEntry extends Notification {
  id: string;
  createdAt: number;
}

/** Observable NotificationApi for the host toast renderer & tests. @public */
export class DefaultNotificationApi implements NotificationApi {
  private readonly subscribers = new Set<(entry: NotificationEntry) => void>();
  private seq = 0;
  readonly history: NotificationEntry[] = [];

  post(notification: Notification): void {
    const entry: NotificationEntry = {
      severity: 'info',
      duration: 4500,
      ...notification,
      id: `notif-${++this.seq}`,
      createdAt: Date.now(),
    };
    this.history.push(entry);
    for (const sub of this.subscribers) {
      try {
        sub(entry);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  subscribe(listener: (entry: NotificationEntry) => void): () => void {
    this.subscribers.add(listener);
    return () => this.subscribers.delete(listener);
  }
}

/** Error-isolated synchronous pub/sub bus. @public */
export class DefaultEventBusApi implements EventBusApi {
  private readonly topics = new Map<string, Set<(payload: unknown) => void>>();

  on<T = unknown>(topic: string, handler: (payload: T) => void): () => void {
    if (!this.topics.has(topic)) this.topics.set(topic, new Set());
    const set = this.topics.get(topic)!;
    set.add(handler as (p: unknown) => void);
    return () => {
      set.delete(handler as (p: unknown) => void);
      if (set.size === 0) this.topics.delete(topic);
    };
  }

  emit<T = unknown>(topic: string, payload: T): void {
    const set = this.topics.get(topic);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[EventBusApi] listener error on "${topic}":`, err);
      }
    }
  }
}

/** ThemeApi that toggles `.dark` on `document.documentElement` and persists choice. @public */
export class DefaultThemeApi implements ThemeApi {
  private mode: 'light' | 'dark' | 'system';
  private readonly listeners = new Set<() => void>();

  constructor(initialMode: 'light' | 'dark' | 'system' = 'system') {
    this.mode = this.readSaved() ?? initialMode;
    this.applyDom();
  }

  getMode() {
    return this.mode;
  }

  setMode(mode: 'light' | 'dark' | 'system') {
    this.mode = mode;
    this.save(mode);
    this.applyDom();
    for (const l of this.listeners) l();
  }

  resolved(): 'light' | 'dark' {
    if (this.mode !== 'system') return this.mode;
    if (typeof globalThis.matchMedia === 'function') {
      return globalThis.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private applyDom() {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', this.resolved() === 'dark');
  }

  private readSaved(): 'light' | 'dark' | 'system' | undefined {
    try {
      const v = globalThis.localStorage?.getItem('plugin-web:theme');
      return v === 'light' || v === 'dark' || v === 'system' ? v : undefined;
    } catch {
      return undefined;
    }
  }

  private save(mode: string) {
    try {
      globalThis.localStorage?.setItem('plugin-web:theme', mode);
    } catch {
      // ignore
    }
  }
}

/** StorageApi-backed ArtifactCatalogApi for decoupled cross-plugin sharing. @public */
export class DefaultArtifactCatalogApi implements ArtifactCatalogApi {
  private readonly bucket: StorageBucket;
  private readonly listeners = new Set<() => void>();

  constructor(storage: StorageApi) {
    this.bucket = storage.forBucket('artifact-catalog');
  }

  async list(kind?: string): Promise<ArtifactRecord[]> {
    const keys = await this.bucket.keys();
    const records: ArtifactRecord[] = [];
    for (const k of keys) {
      const rec = await this.bucket.get<ArtifactRecord>(k);
      if (rec && (!kind || rec.kind === kind)) records.push(rec);
    }
    return records.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async get<TData = unknown>(id: string): Promise<ArtifactRecord<TData> | undefined> {
    return this.bucket.get<ArtifactRecord<TData>>(id);
  }

  async save<TData = unknown>(
    artifact: Omit<ArtifactRecord<TData>, 'updatedAt'>,
  ): Promise<ArtifactRecord<TData>> {
    const full: ArtifactRecord<TData> = { ...artifact, updatedAt: Date.now() };
    await this.bucket.set(full.id, full);
    for (const l of this.listeners) l();
    return full;
  }

  async remove(id: string): Promise<void> {
    await this.bucket.delete(id);
    for (const l of this.listeners) l();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** Default factory set registered by `createApp`. Plugins or app-config can override any of them. @public */
export function createDefaultApiFactories(config: ConfigReader): AnyApiFactory[] {
  return [
    createApiFactory(configApiRef, config),
    createApiFactory(storageApiRef, new BrowserStorageApi()),
    createApiFactory(
      artifactCatalogApiRef,
      ({ storage }) => new DefaultArtifactCatalogApi(storage),
      { storage: storageApiRef },
    ),
    createApiFactory(
      runtimePluginApiRef,
      ({ storage }) => new DefaultRuntimePluginApi(storage),
      { storage: storageApiRef },
    ),
    createApiFactory(notificationApiRef, new DefaultNotificationApi()),
    createApiFactory(eventBusApiRef, new DefaultEventBusApi()),
    createApiFactory(themeApiRef, new DefaultThemeApi(
      (config.getOptionalString('app.theme') as 'light' | 'dark' | 'system' | undefined) ?? 'system',
    )),
  ];
}
