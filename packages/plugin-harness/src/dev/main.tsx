import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { plugins, harnessConfig } from 'virtual:harness-target';
import { PluginDevHarness } from './PluginDevHarness';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PluginDevHarness
      plugins={plugins}
      config={harnessConfig.config}
      routeBindings={harnessConfig.routeBindings}
      initialPath={harnessConfig.initialPath}
    />
  </StrictMode>,
);
