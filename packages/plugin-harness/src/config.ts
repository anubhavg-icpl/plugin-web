import type { RouteBindings } from '@plugin-web/frontend-app-api';

/**
 * Per-plugin harness configuration stored in `plugins/<id>/harness.config.ts`.
 *
 * @public
 */
export interface HarnessConfig {
  /** Peer plugin package names to mount alongside the target plugin in the dev harness. */
  plugins?: string[];
  /** Custom app-config overrides while running inside the dev harness. */
  config?: Record<string, unknown>;
  /** Initial route to open in the dev harness. */
  initialPath?: string;
  /** Optional external route bindings. */
  routeBindings?: RouteBindings;
}

/** @public */
export function defineHarnessConfig(config: HarnessConfig): HarnessConfig {
  return config;
}
