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
