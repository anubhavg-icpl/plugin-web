import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { createApiFactory, storageApiRef } from '@plugin-web/frontend-plugin-api';
import { createApp, MemoryStorageApi } from '@plugin-web/frontend-app-api';
import { plugins } from './plugins';
import { AppRoot } from './AppShell';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
});

afterEach(() => cleanup());

describe('@plugin-web/app integration', () => {
  it('composes all 4 plugins via the extension tree and flows diagrams -> markdown with zero coupling', async () => {
    const app = createApp({
      plugins,
      apis: [createApiFactory(storageApiRef, new MemoryStorageApi())],
      config: { app: { title: 'PluginWeb' } },
    });

    expect(app.tree.errors).toHaveLength(0);
    expect(app.tree.orphans).toHaveLength(0);
    expect(app.navItems.map((i) => i.title)).toEqual([
      'Overview',
      'Diagram Canvas',
      'Markdown Docs',
      'Inspector',
    ]);

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoot app={app} />
      </MemoryRouter>,
    );

    // 1. Overview discovers all 4 active plugins
    expect(await screen.findByText('PluginWeb Workspace')).toBeInTheDocument();
    expect(screen.getByText('4 plugins active')).toBeInTheDocument();

    // 2. Navigate to Diagram Canvas -> auto-publishes starter diagram into ArtifactCatalogApi
    fireEvent.click(screen.getByRole('link', { name: 'Diagram Canvas' }));
    expect(await screen.findByText(/Archify-inspired interactive architecture studio/)).toBeInTheDocument();

    // 3. Navigate to Markdown Docs -> decoupled ::diagram[microkernel-overview] renders live SVG
    fireEvent.click(screen.getByRole('link', { name: 'Markdown Docs' }));
    expect(await screen.findByText('PluginWeb Microkernel Architecture')).toBeInTheDocument();

    // 4. Navigate to Platform Inspector -> shows healthy Extension Tree
    fireEvent.click(screen.getByRole('link', { name: 'Inspector' }));
    expect(await screen.findByText('Tree healthy')).toBeInTheDocument();
  });
});
