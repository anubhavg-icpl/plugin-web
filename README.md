# plugin-web

**The web-only plugin platform** — a Backstage-inspired extension-tree microkernel, harness-first plugin development workflow, component-based UI (`uistacks.dev` tokens + React 19 + Tailwind CSS v4), runtime browser ESM plugin hot-loading, and a **100% Bun-only** monorepo. Zero backend required.

## Architecture

See [`docs/architecture.md`](docs/architecture.md) and [`docs/adr/README.md`](docs/adr/README.md).
For how this platform compares to Backstage itself — aligned architecture flow,
capability matrix, and a ranked advisory — open
[`docs/backstage-comparison.html`](docs/backstage-comparison.html).

- **`packages/frontend-plugin-api`** — Public Plugin SDK (`createFrontendPlugin`, Blueprints, `ApiRef` DI, `RouteRef`, `ConfigReader`)
- **`packages/frontend-app-api`** — Microkernel runtime (`resolveAppTree`, `ApiRegistry`, `RouteBinder`, browser-only default APIs, runtime browser ESM loader, `PluginErrorBoundary`)
- **`packages/plugin-harness`** — Standalone plugin dev harness & automated test harness (`createPluginTestHarness`, `createExtensionTester`, `renderInTestApp`)
- **`packages/ui-kit`** — Shared design tokens & UI Stacks-derived components (the single UI dependency for all plugins)
- **`packages/app`** — Production web host shell (plug-and-play plugin registry, live runtime ESM hot-mounting, sidebar, routing, command palette, error boundaries)
- **`plugins/*`** — Plug-and-play feature plugins (`welcome`, `diagram-canvas`, `markdown-visualizer`, `platform-inspector`)

## Agent Skills

Bundled under `.agents/skills/` (auto-discovered by Pi and Agent Skills-compatible tools):

- `plugin-web-plugin-authoring` — Harness-first plugin authoring, blueprints, `ApiRef`, and UI Kit rules
- `uistacks` — UI Stacks (`uistacks.dev`) React 19 + Tailwind v4 + Motion component workflow
- `impeccable` — Frontend design quality, polish, and anti-slop review vocabulary

## Commands (Bun-only)

```sh
bun install                            # Install workspaces using bun.lock
bun run typecheck                      # Strict TypeScript check across all workspaces
bun run test                           # Vitest + happy-dom suite across SDK, harness, and plugins
bun run test:e2e                       # Headless Chromium E2E suite (Playwright, desktop + mobile)
bun run harness -- diagram-canvas      # Develop any single plugin in isolation
bun run dev                            # Run the full web host application
bun run build                          # Production static SPA build (zero backend)
bun run create-plugin -- my-plugin     # Scaffold a new plug-and-play plugin package
```

## Testing

- **Unit / component** — `bun run test` (Vitest + happy-dom, per workspace).
- **Automated E2E (headless)** — `bun run test:e2e` builds the app and runs the
  Playwright suite in `packages/app/e2e`: every plugin route, 404 empty state,
  sidebar + burger navigation, ⌘K command palette, dark-mode persistence, mobile
  overflow, focus-ring visibility, grid-card alignment, and a regression guard
  that fails if Tailwind `@source` scanning ever breaks again (control sizes
  collapse from 32px to content height).
- **Manual visual audit** — with the preview server running (`bun run preview`):
  `bun run shots` captures per-route, per-viewport, light/dark screenshots into
  `shots/`, and `bun run audit:ui` runs the DOM-level audit (contrast ratios,
  grid alignment, horizontal overflow, heading order, focus visibility, touch
  targets) across all pages. First Playwright run needs `npx playwright install chromium`.

## Deployment

Pushes to `main` deploy the static SPA to **GitHub Pages** via
[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml): the
build runs with `VITE_BASE=/plugin-web/`, and `index.html` is copied to
`404.html` so deep links like `/plugin-web/diagrams` boot the app (Pages has no
SPA fallback of its own). Enable it once under **Settings → Pages → Source:
GitHub Actions**. To preview the Pages build locally:

```sh
VITE_BASE=/plugin-web/ bun run build && cp packages/app/dist/index.html packages/app/dist/404.html
cd packages/app && VITE_BASE=/plugin-web/ bun run preview   # serves http://localhost:4173/plugin-web/
```
