import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import {
  createFrontendPlugin,
  createApiRef,
  createApiFactory,
  createRouteRef,
  PageBlueprint,
  NavItemBlueprint,
  ApiBlueprint,
  notificationApiRef,
  storageApiRef,
  useApi,
  coreExtensionData,
} from '@plugin-web/frontend-plugin-api';
import {
  createPluginTestHarness,
  renderInTestApp,
  createExtensionTester,
  PluginDevHarness,
} from '../src';
import { render } from '@testing-library/react';

afterEach(() => cleanup());

const greetApiRef = createApiRef<{ say(): string }>({ id: 'demo.greet' });

function DemoPage() {
  const greet = useApi(greetApiRef);
  const notifs = useApi(notificationApiRef);
  const storage = useApi(storageApiRef);
  return (
    <div>
      <h1>{greet.say()}</h1>
      <button
        type="button"
        onClick={() => {
          notifs.post({ message: 'pinged', severity: 'success' });
          void storage.forBucket('demo').set('last', 'ok');
        }}
      >
        Ping
      </button>
    </div>
  );
}

const demoRouteRef = createRouteRef({ id: 'demo.home' });

const demoPlugin = createFrontendPlugin({
  id: 'demo',
  extensions: [
    ApiBlueprint.make({
      name: 'greet',
      params: { factory: createApiFactory(greetApiRef, { say: () => 'Hello from plugin' }) },
    }),
    PageBlueprint.make({
      name: 'home',
      params: {
        defaultPath: '/demo',
        defaultTitle: 'Demo',
        routeRef: demoRouteRef,
        element: <DemoPage />,
      },
    }),
    NavItemBlueprint.make({
      name: 'nav',
      params: { routeRef: demoRouteRef, title: 'Demo' },
    }),
  ],
});

describe('@plugin-web/plugin-harness', () => {
  it('mounts a plugin in isolation, renders routes, and captures notifications & storage', async () => {
    const harness = createPluginTestHarness({ plugins: [demoPlugin] });
    harness.assertHealthy();

    renderInTestApp(harness, '/demo');
    expect(await screen.findByText('Hello from plugin')).toBeInTheDocument();

    screen.getByRole('button', { name: 'Ping' }).click();
    expect(harness.notifications.history).toHaveLength(1);
    expect(harness.notifications.history[0]?.message).toBe('pinged');
    expect(await harness.storage.forBucket('demo').get('last')).toBe('ok');
  });

  it('supports overriding plugin APIs in tests without modifying plugin code', async () => {
    const harness = createPluginTestHarness({
      plugins: [demoPlugin],
      apis: [createApiFactory(greetApiRef, { say: () => 'Mocked greeting' })],
    });
    renderInTestApp(harness, '/demo');
    expect(await screen.findByText('Mocked greeting')).toBeInTheDocument();
  });

  it('unit-tests a single extension via createExtensionTester', () => {
    const ext = PageBlueprint.make({
      name: 'solo',
      params: { defaultPath: '/solo', defaultTitle: 'Solo', element: <p>Solo View</p> },
    });
    const tester = createExtensionTester(ext, { config: { path: '/overridden', title: 'Custom' } });

    expect(tester.get(coreExtensionData.routePath)).toBe('/overridden');
    expect(tester.get(coreExtensionData.title)).toBe('Custom');

    tester.render();
    expect(screen.getByText('Solo View')).toBeInTheDocument();
  });

  it('renders PluginDevHarness with plugin stage and inspector', () => {
    render(<PluginDevHarness plugins={[demoPlugin]} />);
    expect(screen.getByText('Plugin Harness')).toBeInTheDocument();
    expect(screen.getByText('Hello from plugin')).toBeInTheDocument();
    expect(screen.getByLabelText('Harness Inspector')).toBeInTheDocument();
  });
});
