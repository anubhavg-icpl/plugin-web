# Architecture

```
plugin-web/
├── packages/
│   ├── frontend-plugin-api/     # Public SDK: blueprints, ApiRef, RouteRef, createFrontendPlugin
│   ├── frontend-app-api/        # Microkernel: extension tree resolver, DI container, route binder
│   ├── plugin-harness/          # createPluginTestHarness + standalone dev harness app
│   ├── ui-kit/                  # Design tokens + UI Stacks-based components (the ONLY UI dependency of plugins)
│   └── app/                     # Production host shell (auto-discovers plugins)
├── plugins/                     # Feature plugins (each a workspace package)
│   ├── welcome/
│   ├── diagram-canvas/
│   ├── markdown-visualizer/
│   └── platform-inspector/
└── docs/
    ├── adr/                     # Architecture decision records
    └── architecture.md         # This document
```

## Core concepts (Backstage-inspired, web-only)

| Concept | Purpose |
|---|---|
| **Extension** | A unit of functionality. Declares `attachTo: { id, input }`. |
| **Extension point** | A host-defined extension with *inputs*. E.g. `app/routes`, `app/nav`, `app/apis`, `app/settings`. |
| **Blueprint** | A factory for a well-known extension kind: `PageBlueprint`, `NavItemBlueprint`, `ApiBlueprint`, `SettingsBlueprint`, `SignInBlueprint`. |
| **Extension data** | Typed outputs an extension contributes (`core.title`, `core.routing.path`, `core.reactElement`). Inputs filter by data refs. |
| **Plugin** | `createFrontendPlugin({ id, extensions })` — a named bundle of extensions. |
| **ApiRef / ApiFactory** | Typed DI. Plugins ask for `storageApiRef`, `notificationApiRef`, etc. |
| **RouteRef** | Decoupled navigation between plugins. |
| **app-config** | Declarative `app-config.json`: enable/disable plugins, bind routes, override params. |

## Extension tree (how the shell is built)

```
app (root)
├── routes   ← PageBlueprint, NavItemBlueprint
├── nav      ← NavItemBlueprint
├── apis     ← ApiBlueprint
├── components/env ← EnvBlueprint (theme, error boundary)
└── components/root ← RootBlueprint (global providers)
```

The host never imports a plugin's internals; it only reads the resolved tree. A broken plugin is isolated by its own ErrorBoundary.

## Storage (web-only)

All persistence is client-side: `StorageApi` (IndexedDB) for documents, `StorageApi` with a namespaced key for settings, `ConfigApi` for `app-config.json`.

## Development workflow (Bun-only)

1. `bun run harness -- <plugin-id>`: mount one plugin in the dev harness with mock APIs + inspector.
2. Tests use `createPluginTestHarness()` from `@plugin-web/plugin-harness`.
3. `bun run create-plugin -- <name>` scaffolds a plugin with tests + harness config.
4. Plug into the app: register one line in `packages/app/src/plugins.ts`, or hot-load an external ES module at runtime in **Platform Inspector → Runtime ESM**.
