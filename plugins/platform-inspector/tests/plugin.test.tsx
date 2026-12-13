import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { createPluginTestHarness, renderInTestApp } from '@plugin-web/plugin-harness';
import { platformInspectorPlugin } from '../src';

afterEach(() => cleanup());

describe('platform-inspector plugin', () => {
  it('mounts cleanly and renders the live Extension Tree via UI Stacks TreeView', async () => {
    const harness = createPluginTestHarness({ plugins: [platformInspectorPlugin] });
    harness.assertHealthy();

    expect(harness.tree.find('platform-inspector/page/main')).toBeDefined();
    renderInTestApp(harness, '/inspector');

    expect(await screen.findByText('Platform Inspector')).toBeInTheDocument();
    expect(screen.getByText('Tree healthy')).toBeInTheDocument();
    expect(screen.getByText('platform-inspector/page/main')).toBeInTheDocument();
  });
});
