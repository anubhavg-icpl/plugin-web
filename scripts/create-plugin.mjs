#!/usr/bin/env bun
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rawName = process.argv[2];

if (!rawName || rawName === '--help' || rawName === '-h') {
  console.log('Usage: bun run create-plugin -- <plugin-id>');
  console.log('Example: bun run create-plugin -- notes-board');
  process.exit(rawName ? 0 : 1);
}

const id = rawName.toLowerCase().replace(/^plugin-/, '');
if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error(`Invalid plugin id "${rawName}". Use lowercase letters, digits, and hyphens.`);
  process.exit(1);
}

const pascal = id
  .split('-')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join('');
const camel = pascal.charAt(0).toLowerCase() + pascal.slice(1);
const title = id
  .split('-')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join(' ');

const targetDir = resolve(root, 'plugins', id);
if (existsSync(targetDir)) {
  console.error(`Directory already exists: ${targetDir}`);
  process.exit(1);
}

mkdirSync(resolve(targetDir, 'src/components'), { recursive: true });
mkdirSync(resolve(targetDir, 'tests'), { recursive: true });

const files = {
  'package.json': JSON.stringify(
    {
      name: `@plugin-web/plugin-${id}`,
      version: '0.1.0',
      description: `${title} plugin for plugin-web`,
      type: 'module',
      main: './src/index.ts',
      types: './src/index.ts',
      exports: {
        '.': {
          types: './src/index.ts',
          default: './src/index.ts',
        },
      },
      scripts: {
        typecheck: 'tsc --noEmit -p tsconfig.json',
        test: 'vitest run',
      },
      dependencies: {
        '@plugin-web/frontend-plugin-api': 'workspace:*',
        '@plugin-web/ui-kit': 'workspace:*',
        'lucide-react': '^1.91.0',
        react: '^19.3.1',
        'react-dom': '^19.3.1',
      },
      devDependencies: {
        '@plugin-web/plugin-harness': 'workspace:*',
        '@testing-library/jest-dom': '^6.9.1',
        '@testing-library/react': '^16.3.3',
        'happy-dom': '^21.0.4',
      },
    },
    null,
    2,
  ) + '\n',

  'tsconfig.json': JSON.stringify(
    {
      extends: '../../tsconfig.base.json',
      compilerOptions: {
        noEmit: true,
        types: ['vite/client'],
      },
      include: ['src', 'tests', 'harness.config.ts'],
    },
    null,
    2,
  ) + '\n',

  'vitest.config.ts': `import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['../../scripts/vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.{test,spec}.{ts,tsx}'],
  },
});
`,

  'harness.config.ts': `import { defineHarnessConfig } from '@plugin-web/plugin-harness/config';

export default defineHarnessConfig({
  initialPath: '/${id}',
});
`,

  'src/routes.ts': `import { createRouteRef } from '@plugin-web/frontend-plugin-api';

export const ${camel}RouteRef = createRouteRef({ id: '${id}.main' });
`,

  [`src/components/${pascal}Page.tsx`]: `import { notificationApiRef, useApi } from '@plugin-web/frontend-plugin-api';
import { Badge, Button, Card, CardHeader, PageHeader, PageShell } from '@plugin-web/ui-kit';

export function ${pascal}Page() {
  const notifications = useApi(notificationApiRef);

  return (
    <PageShell>
      <PageHeader
        title="${title}"
        subtitle="Plug-and-play plugin powered by @plugin-web/ui-kit"
        badge={<Badge tone="accent">Plugin</Badge>}
        actions={
          <Button
            onClick={() =>
              notifications.post({
                title: '${title}',
                message: 'Plugin action triggered successfully.',
                severity: 'success',
              })
            }
          >
            Test action
          </Button>
        }
      />
      <Card>
        <CardHeader
          title="Ready to build"
          description="Develop this plugin in isolation via bun run harness -- ${id}."
        />
      </Card>
    </PageShell>
  );
}
`,

  'src/plugin.tsx': `import { Puzzle } from 'lucide-react';
import {
  createFrontendPlugin,
  PageBlueprint,
  NavItemBlueprint,
} from '@plugin-web/frontend-plugin-api';
import { ${camel}RouteRef } from './routes';
import { ${pascal}Page } from './components/${pascal}Page';

export const ${camel}Plugin = createFrontendPlugin({
  id: '${id}',
  extensions: [
    PageBlueprint.make({
      name: 'main',
      params: {
        defaultPath: '/${id}',
        defaultTitle: '${title}',
        routeRef: ${camel}RouteRef,
        element: <${pascal}Page />,
      },
    }),
    NavItemBlueprint.make({
      name: 'nav',
      params: {
        routeRef: ${camel}RouteRef,
        title: '${title}',
        icon: <Puzzle className="size-4" strokeWidth={1.75} />,
        order: 50,
      },
    }),
  ],
});

export default ${camel}Plugin;
`,

  'src/index.ts': `export { ${camel}Plugin, default } from './plugin';
export { ${camel}RouteRef } from './routes';
`,

  'tests/plugin.test.tsx': `import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { createPluginTestHarness, renderInTestApp } from '@plugin-web/plugin-harness';
import { ${camel}Plugin } from '../src';

afterEach(() => cleanup());

describe('${id} plugin', () => {
  it('registers extensions cleanly and renders in the harness', async () => {
    const harness = createPluginTestHarness({ plugins: [${camel}Plugin] });
    harness.assertHealthy();

    expect(harness.tree.find('${id}/page/main')).toBeDefined();
    renderInTestApp(harness, '/${id}');

    expect(await screen.findByText('${title}')).toBeInTheDocument();
  });
});
`,
};

for (const [relPath, content] of Object.entries(files)) {
  writeFileSync(resolve(targetDir, relPath), content);
}

console.log(`Scaffolded plugin "@plugin-web/plugin-${id}" at plugins/${id}`);
console.log('Next steps:');
console.log('  1. bun install');
console.log(`  2. bun run harness -- ${id}`);
console.log(`  3. bun --bun --filter @plugin-web/plugin-${id} test`);
console.log('  4. Register it in packages/app/src/plugins.ts when ready.');
