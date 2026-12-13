import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { createPluginTestHarness, renderInTestApp } from '@plugin-web/plugin-harness';
import { welcomePlugin } from '../src';

afterEach(() => cleanup());

describe('welcome plugin', () => {
  it('mounts cleanly and lists active plugins from appTreeApiRef', async () => {
    const harness = createPluginTestHarness({ plugins: [welcomePlugin] });
    harness.assertHealthy();

    expect(harness.tree.find('welcome/page/main')).toBeDefined();
    expect(harness.tree.find('welcome/nav-item/nav')).toBeDefined();

    renderInTestApp(harness, '/');
    expect(await screen.findByText('PluginWeb Workspace')).toBeInTheDocument();
    expect(screen.getByText('1 plugins active')).toBeInTheDocument();
    expect(screen.getByText('Installed Plugins')).toBeInTheDocument();
  });
});
