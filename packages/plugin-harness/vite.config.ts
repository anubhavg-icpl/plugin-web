import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function harnessTargetPlugin(): Plugin {
  const virtualId = 'virtual:harness-target';
  const resolvedId = '\0' + virtualId;
  const repoRoot = resolve(__dirname, '../..');
  const targetName = process.env.HARNESS_PLUGIN || 'welcome';

  return {
    name: 'plugin-web-harness-target',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      const pluginDir = resolve(repoRoot, 'plugins', targetName);
      const entry = resolve(pluginDir, 'src/index.ts');
      const cfgPath = resolve(pluginDir, 'harness.config.ts');
      const uiKitCss = resolve(repoRoot, 'packages/ui-kit/src/styles/globals.css');

      if (!existsSync(entry)) {
        throw new Error(
          `[plugin-harness] Plugin "${targetName}" not found at ${entry}. Pass a folder name under plugins/.`,
        );
      }

      const lines = [
        existsSync(uiKitCss) ? `import ${JSON.stringify(uiKitCss)};` : '',
        `import * as pluginModule from ${JSON.stringify(entry)};`,
        existsSync(cfgPath)
          ? `import harnessConfig from ${JSON.stringify(cfgPath)};`
          : `const harnessConfig = {};`,
        `const resolved = pluginModule.default ?? Object.values(pluginModule).find(v => v && v.$$type === '@plugin-web/FrontendPlugin');`,
        `if (!resolved) throw new Error('Plugin entry must export a FrontendPlugin');`,
        `export const plugins = [resolved];`,
        `export { harnessConfig };`,
      ];
      return lines.filter(Boolean).join('\n');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), harnessTargetPlugin()],
  server: {
    port: 4170,
  },
});
