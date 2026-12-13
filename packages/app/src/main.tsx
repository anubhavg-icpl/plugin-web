import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@plugin-web/ui-kit/styles.css';
import * as uiKit from '@plugin-web/ui-kit';
import {
  BrowserStorageApi,
  DefaultRuntimePluginApi,
  installRuntimeBridge,
} from '@plugin-web/frontend-app-api';
import { plugins } from './plugins';
import { DynamicAppHost } from './DynamicAppHost';

async function loadAppConfig(): Promise<Record<string, unknown>> {
  let base: Record<string, unknown> = {};
  try {
    // BASE_URL is '/' locally and '/plugin-web/' on GitHub Pages builds.
    const res = await fetch(`${import.meta.env.BASE_URL}app-config.json`);
    if (res.ok) {
      base = (await res.json()) as Record<string, unknown>;
    }
  } catch {
    // Fallback to empty defaults when running in static offline preview
  }

  let storedDisabled: string[] = [];
  try {
    const raw = window.localStorage.getItem('plugin-web:app-settings:disabledPlugins');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) storedDisabled = parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // ignore storage errors
  }

  const appSection =
    base.app && typeof base.app === 'object' ? (base.app as Record<string, unknown>) : {};
  const configDisabled = Array.isArray(appSection.disabledPlugins)
    ? (appSection.disabledPlugins as string[])
    : [];

  return {
    ...base,
    app: {
      ...appSection,
      disabledPlugins: Array.from(new Set([...configDisabled, ...storedDisabled])),
    },
  };
}

async function bootstrap() {
  // Expose React + SDK + UI Kit bridge for zero-rebuild external browser ESM plugins
  installRuntimeBridge({ ui: uiKit });

  const config = await loadAppConfig();
  const storage = new BrowserStorageApi();
  const runtimePlugins = new DefaultRuntimePluginApi(
    storage,
    new Set(plugins.map((p) => p.id)),
  );
  await runtimePlugins.restoreAll();

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <DynamicAppHost
          builtinPlugins={plugins}
          config={config}
          storage={storage}
          runtimePlugins={runtimePlugins}
        />
      </BrowserRouter>
    </StrictMode>,
  );
}

void bootstrap();
