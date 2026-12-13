import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@plugin-web/ui-kit/styles.css';
import { createApp } from '@plugin-web/frontend-app-api';
import { plugins } from './plugins';
import { AppRoot } from './AppShell';

async function loadAppConfig(): Promise<Record<string, unknown>> {
  let base: Record<string, unknown> = {};
  try {
    const res = await fetch('/app-config.json');
    if (res.ok) {
      base = (await res.json()) as Record<string, unknown>;
    }
  } catch {
    // Fallback to empty defaults when running in static offline preview
  }

  // Merge user runtime plugin preferences stored by Platform Inspector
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
  const config = await loadAppConfig();
  const app = createApp({ plugins, config });

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <AppRoot app={app} />
      </BrowserRouter>
    </StrictMode>,
  );
}

void bootstrap();
