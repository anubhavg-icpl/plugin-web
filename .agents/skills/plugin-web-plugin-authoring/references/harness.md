# Harness

The harness lets you develop and verify a plugin without the real host shell.

## Standalone dev harness

```sh
npm run harness -- markdown-visualizer
```

Opens Vite with **only** the chosen plugin mounted plus the harness chrome: plugin list, extension-tree inspector, API registry viewer, mock API editor, route tester, light/dark toggle.

Each plugin's `harness.config.ts` declares which peer plugins (if any) it needs in the harness:

```ts
import { defineHarnessConfig } from '@plugin-web/plugin-harness/config';
export default defineHarnessConfig({ plugins: ['@plugin-web/plugin-welcome'] });
```

## Test harness (`createPluginTestHarness`)

```tsx
import { createPluginTestHarness, renderInTestApp } from '@plugin-web/plugin-harness';
import { screen } from '@testing-library/react';

const harness = await createPluginTestHarness({
  plugins: [myPlugin],
  apis: { [artifactCatalogApiRef]: fakeCatalog },
});

it('renders the page', async () => {
  await renderInTestApp(harness, '/my');
  expect(await screen.findByText('My Plugin')).toBeInTheDocument();
});
```

Returned surface:

| Member | Purpose |
|---|---|
| `tree` | Resolved extension tree (`find(id)`, `tree.root`) |
| `apis` | `ApiRegistry` for direct invocation: `apis.get(ref)` |
| `apis.set(ref, impl)` | Swap an implementation at runtime |
| `render(path)` | Render the route at `path` inside the test app |
| `router` | `createMemoryRouter`-based router |
| `renderMiddleware` | Render with extra providers (theme, query) |

## Mock APIs

The harness ships default mocks for every platform `ApiRef`: `storageApiRef`, `notificationApiRef`, `eventBusApiRef`, `themeApiRef`, `configApiRef`. Override any with `apis: { [ref]: impl }`.

## Checklist for every plugin PR

- Extension ids asserted.
- Page renders with mocked APIs.
- API contract test for any ApiRef the plugin provides.
