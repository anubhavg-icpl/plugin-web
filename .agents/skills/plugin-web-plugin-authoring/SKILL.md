---
name: plugin-web-plugin-authoring
description: Use when authoring, scaffolding, testing, or reviewing a plugin for the plugin-web platform (Backstage-style web-only plugin system). Covers harness-first development, blueprints, ApiRef DI, RouteRef, and the UI Kit rules.
---

# Authoring plugins for plugin-web

Work **harness-first**. Never wire a plugin into the host app until it passes its own harness tests.

## 1. Scaffold

```sh
bun run create-plugin -- my-plugin
```

Creates `plugins/my-plugin` (a workspace package `@plugin-web/plugin-my-plugin`) with `src/plugin.ts`, `src/components/`, `src/apis/`, `tests/`, and a `harness.config.ts`.

## 2. Define the plugin

`src/plugin.ts`:

```ts
import { createFrontendPlugin } from '@plugin-web/frontend-plugin-api';
import { MyPage } from './components/MyPage';

export const myPlugin = createFrontendPlugin({
  id: 'my-plugin',
  extensions: [/* ... */],
});
```

## 3. Add extensions with blueprints

- **Page**: `PageBlueprint.make({ namespace: 'app', params: { defaultPath: '/my', defaultTitle: 'My' } })`
  wrapped with `.configure({ config: { path, title } })` only if configurable.
- **Nav item**: `NavItemBlueprint.make({ namespace: 'app' })`, `attachTo: { id: 'app/nav', input: 'items' }`.
- **API**: `ApiBlueprint.make({ namespace: 'app' }).create({ getValue: () => myService })` — see `references/api.md`.
- **Command**: `CommandBlueprint` (command palette).

Every extension needs a stable id: `<plugin-id>/page/main`, `<plugin-id>/api/<name>`.

## 4. Depend on services via ApiRef

```ts
import { storageApiRef, notificationApiRef } from '@plugin-web/frontend-plugin-api';

const page = PageBlueprint.make({ namespace: 'app' })
  .configure({ factory: myPluginPageFactory })
  .create({ ... });
```

Use `useApi(storageApiRef)` inside components. **Never** import another plugin's code. Cross-plugin calls go through `ApiRef` (contract) or `ExternalRouteRef` (navigation).

## 5. UI rules

- Import UI only from `@plugin-web/ui-kit`. No raw Tailwind primitives in plugins, no hand-rolled buttons/inputs/modals.
- Check `packages/ui-kit/src` for an existing component before writing one.
- Follow Impeccable: visible focus states, 44px touch targets, no cramped padding, reduced-motion respected, headings in order, real empty/loading/error states (never blank).

## 6. Test with the harness

`tests/plugin.test.tsx`:

```tsx
import { createPluginTestHarness } from '@plugin-web/plugin-harness';
import { myPlugin } from '../src/plugin';

const harness = await createPluginTestHarness({ plugins: [myPlugin] });
expect(harness.tree.find('my-plugin/page/main')).toBeDefined();
```

`references/harness.md` documents `renderInTestApp`, mocking APIs, and the standalone dev harness.

## 7. Wire into the app (last step)

Add the plugin to `packages/app/src/plugins.ts`. It must appear in the sidebar and route without any other host change.

## 8. Definition of done

- [ ] `bun run typecheck && bun run test` green
- [ ] Harness tests cover: extension ids, page renders, API contract
- [ ] No plugin-to-plugin imports (`rg "from '@plugin-web/plugin-" plugins/<name>/src`)
- [ ] Uses only `@plugin-web/ui-kit` for UI
- [ ] Sidebar entry + route work in the host app
