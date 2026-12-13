# plugin-web

**The web-only plugin platform** — a Backstage-inspired extension-tree microkernel, harness-first plugin development workflow, and component-based UI (`uistacks.dev` tokens + React 19 + Tailwind CSS v4). Zero backend required.

## Architecture

See [`docs/architecture.md`](docs/architecture.md) and [`docs/adr/README.md`](docs/adr/README.md).

- **`packages/frontend-plugin-api`** — Public Plugin SDK (`createFrontendPlugin`, Blueprints, `ApiRef` DI, `RouteRef`, `ConfigReader`)
- **`packages/frontend-app-api`** — Microkernel runtime (`resolveAppTree`, `ApiRegistry`, `RouteBinder`, browser-only default APIs, `PluginErrorBoundary`)
- **`packages/plugin-harness`** — Standalone plugin dev harness & automated test harness (`createPluginTestHarness`, `renderInTestApp`)
- **`packages/ui-kit`** — Shared design tokens & UI Stacks-derived components (the single UI dependency for all plugins)
- **`packages/app`** — Production web host shell (plug-and-play plugin discovery, sidebar, routing, command palette, error boundaries)
- **`plugins/*`** — Plug-and-play feature plugins (`welcome`, `diagram-canvas`, `markdown-visualizer`, `platform-inspector`)

## Agent Skills

Bundled under `.agents/skills/` (auto-discovered by Pi and Agent Skills-compatible tools):

- `plugin-web-plugin-authoring` — Harness-first plugin authoring, blueprints, `ApiRef`, and UI Kit rules
- `uistacks` — UI Stacks (`uistacks.dev`) React 19 + Tailwind v4 + Motion component workflow
- `impeccable` — Frontend design quality, polish, and anti-slop review vocabulary

## Commands

```sh
npm install
npm run typecheck           # Strict TypeScript check across all workspaces
npm test                    # Vitest suite across SDK, harness, and plugins
npm run harness -- welcome  # Develop any single plugin in isolation
npm run dev                 # Run the full host application
npm run build               # Production static SPA build (zero backend)
npm run create-plugin foo   # Scaffold a new plug-and-play plugin package
```
