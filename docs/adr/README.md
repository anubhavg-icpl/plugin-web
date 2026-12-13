# Architecture Decision Records

Format: [MADR](https://adr.github.io/madr/). Status is one of `proposed`, `accepted`, `superseded`.

## ADR-0001: Adopt a Backstage-style extension-tree microkernel for the web

- **Status**: accepted
- **Context**: We need a plugin system that is purely web-based (no backend), production-grade, and "plug and play": dropping a plugin into the repo (or loading it at runtime) should require zero changes to the host shell. Backstage's new frontend system is the most mature web plugin architecture in existence; it uses a *microkernel* where the shell knows nothing about plugins, and everything (pages, nav, APIs, settings) is an *extension* attached to a named *extension point*.
- **Decision**: Implement our own web-only adaptation: `createFrontendPlugin` → extensions → `attachTo: { id, input }` → host-provided extension points resolve a tree.
- **Consequences**: Host shell stays tiny and stable. Plugins are independently testable with a harness because the tree can be resolved without rendering the real shell.

## ADR-0002: Harness first, features second

- **Status**: accepted
- **Context**: Plugin authors need to develop and test plugins in isolation, exactly like Backstage's `frontend-test-utils` and dev harness.
- **Decision**: `packages/plugin-harness` ships before any feature plugin. It provides (a) `createPluginTestHarness()` for unit/integration tests with mock APIs, and (b) a standalone dev harness app (`bun run harness -- <plugin>`) that mounts a single plugin with an inspector.
- **Consequences**: Every plugin PR must include harness-based tests. The harness is a public, versioned package.

## ADR-0003: React 19 + TypeScript (strict) + Vite 8 + Bun workspaces

- **Status**: accepted
- **Context**: Matches Backstage's model (React + extension data as React elements), gives best-in-class typing for blueprints, and Vite 8 (rolldown) ships native Android/ARM64 bindings, which matters for our Termux dev environment.
- **Decision**: React 19.3, TS 5.9 strict, Vite 8, Vitest 5 (`happy-dom`), Bun workspaces monorepo (`bun.lock`).
- **Consequences**: Plugins are plain Bun workspace packages (`workspace:*`); fast installs and single runtime across scripts, CI, and tooling.

## ADR-0004: UI is component-based, sourced from UI Stacks (uistacks.dev) + Impeccable design rules

- **Status**: accepted
- **Context**: The user wants minimal hand-written UI code, high visual quality, and reusable components. UI Stacks provides MIT React 19 + Tailwind v4 + Motion components designed for agents; Impeccable provides deterministic slop-detection rules.
- **Decision**: `packages/ui-kit` owns design tokens and wraps UI Stacks components. Plugins never import Tailwind primitives directly; they compose `@plugin-web/ui-kit`. A project skill (`.agents/skills/plugin-web-plugin-authoring`) encodes the workflow.
- **Consequences**: Consistent look across plugins; changing the theme changes every plugin.

## ADR-0005: Typed dependency injection via `ApiRef` / `ApiFactory`, backed by browser storage

- **Status**: accepted
- **Context**: Cross-cutting services (storage, notifications, events, artifacts) must be swappable without touching plugins.
- **Decision**: Backstage-style `createApiRef<T>()` + `createApiFactory()`. Default implementations are client-side only (IndexedDB/localStorage). A future backend only replaces an `ApiFactory`.
- **Consequences**: Plugins depend on contracts, not implementations.

## ADR-0006: Decoupled routing via `RouteRef`

- **Status**: accepted
- **Context**: Plugins must link to each other without importing each other.
- **Decision**: Plugins declare `RouteRef`s, `PageBlueprint` binds them, and the app binder connects them at composition time. Cross-plugin navigation uses `ExternalRouteRef` bound in `app-config`.
- **Consequences**: No plugin-to-plugin imports, ever.

## ADR-0007: Bun-only toolchain & zero-rebuild runtime ESM plugins

- **Status**: accepted
- **Context**: Maintaining separate package managers or lockfiles introduces drift, slow workspace iteration, and inconsistent CI. At the same time, browser consumers should be able to hot-load external web ES module plugins without rebuilding.
- **Decision**: Enforce Bun (`packageManager: "bun@1.4.5"`, `bunfig.toml`, `bun.lock`, `preinstall` guard, `happy-dom` test environment) across all local scripts, scaffolder output, and GitHub Actions CI. Expose a frozen `globalThis.__PLUGIN_WEB_RUNTIME__` bridge so external browser ESM plugins run with zero backend and zero rebuild.
- **Consequences**: Single deterministic lockfile (`bun.lock`), parallel workspace execution via `bun --bun --filter '*'`, and instant browser plugin loading.
