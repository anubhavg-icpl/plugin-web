import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import {
  createFrontendPlugin,
  createApiRef,
  createApiFactory,
  createRouteRef,
  createExternalRouteRef,
  createExtension,
  PageBlueprint,
  NavItemBlueprint,
  ApiBlueprint,
  CommandBlueprint,
  storageApiRef,
  eventBusApiRef,
  coreExtensionData,
} from '@plugin-web/frontend-plugin-api';
import {
  createApp,
  ApiRegistry,
  appTreeApiRef,
  MemoryStorageApi,
  installRuntimeBridge,
  loadRuntimePluginFromCode,
  loadRuntimePluginFromUrl,
  DefaultRuntimePluginApi,
} from '../src';

describe('@plugin-web/frontend-app-api', () => {
  it('resolves plugins into an AppTree with routes, nav, commands, and APIs', () => {
    const homeRef = createRouteRef({ id: 'alpha.home' });
    const counterRef = createApiRef<{ inc(): number }>({ id: 'alpha.counter' });
    let count = 0;

    const alpha = createFrontendPlugin({
      id: 'alpha',
      extensions: [
        ApiBlueprint.make({
          name: 'counter',
          params: { factory: createApiFactory(counterRef, { inc: () => ++count }) },
        }),
        PageBlueprint.make({
          name: 'home',
          params: {
            defaultPath: '/alpha',
            defaultTitle: 'Alpha',
            routeRef: homeRef,
            element: createElement('div', null, 'Alpha page'),
          },
        }),
        NavItemBlueprint.make({
          name: 'nav',
          params: { routeRef: homeRef, title: 'Alpha', order: 10 },
        }),
        CommandBlueprint.make({
          name: 'bump',
          params: {
            title: 'Bump counter',
            run: (apis) => {
              apis.get(counterRef)?.inc();
            },
          },
        }),
      ],
    });

    const app = createApp({ plugins: [alpha] });

    expect(app.routes).toHaveLength(1);
    expect(app.routes[0]?.path).toBe('/alpha');
    expect(app.navItems).toHaveLength(1);
    expect(app.navItems[0]?.path).toBe('/alpha');
    expect(app.apis.get(counterRef)?.inc()).toBe(1);
    app.commands[0]?.run();
    expect(count).toBe(2);
    expect(app.apis.get(appTreeApiRef)?.tree.find('alpha/page/home')).toBeDefined();
  });

  it('resolves transitive API dependencies and detects cycles', () => {
    const aRef = createApiRef<number>({ id: 'a' });
    const bRef = createApiRef<number>({ id: 'b' });
    const reg = ApiRegistry.from([
      createApiFactory(aRef, 10),
      createApiFactory(bRef, ({ a }) => a * 2, { a: aRef }),
    ]);
    expect(reg.get(bRef)).toBe(20);

    const c1 = createApiRef<number>({ id: 'c1' });
    const c2 = createApiRef<number>({ id: 'c2' });
    const cyclic = ApiRegistry.from([
      createApiFactory(c1, ({ c2: v }) => v + 1, { c2 }),
      createApiFactory(c2, ({ c1: v }) => v + 1, { c1 }),
    ]);
    expect(() => cyclic.get(c1)).toThrow(/Circular API dependency/);
  });

  it('applies app.extensions config overrides and disables plugins/extensions', () => {
    const refA = createRouteRef({ id: 'p.a' });
    const plugin = createFrontendPlugin({
      id: 'p',
      extensions: [
        PageBlueprint.make({
          name: 'a',
          params: { defaultPath: '/a', defaultTitle: 'A', routeRef: refA, element: createElement('div') },
        }),
        PageBlueprint.make({
          name: 'b',
          params: { defaultPath: '/b', defaultTitle: 'B', element: createElement('div') },
        }),
      ],
    });

    const app = createApp({
      plugins: [plugin],
      config: {
        app: {
          extensions: [
            { 'p/page/a': { config: { path: '/custom-a', title: 'Custom A' } } },
            { 'p/page/b': false },
          ],
        },
      },
    });

    expect(app.routes).toHaveLength(1);
    expect(app.routes[0]?.path).toBe('/custom-a');
    expect(app.routes[0]?.title).toBe('Custom A');
  });

  it('isolates broken extension factories without aborting sibling extensions', () => {
    const broken = createFrontendPlugin({
      id: 'broken',
      extensions: [
        createExtension({
          name: 'boom',
          attachTo: { id: 'app/root', input: 'routes' },
          output: [coreExtensionData.title],
          factory() {
            throw new Error('boom!');
          },
        }),
        PageBlueprint.make({
          name: 'ok',
          params: { defaultPath: '/ok', defaultTitle: 'OK', element: createElement('div') },
        }),
      ],
    });

    const app = createApp({ plugins: [broken] });
    expect(app.tree.errors).toHaveLength(1);
    expect(app.tree.errors[0]?.nodeId).toBe('broken/boom');
    expect(app.routes).toHaveLength(1);
    expect(app.routes[0]?.path).toBe('/ok');
  });

  it('binds ExternalRouteRefs without plugin-to-plugin imports', () => {
    const targetRef = createRouteRef({ id: 'b.page' });
    const externalRef = createExternalRouteRef({ id: 'a.toB' });

    const pluginB = createFrontendPlugin({
      id: 'b',
      extensions: [
        PageBlueprint.make({
          name: 'main',
          params: { defaultPath: '/b-page', defaultTitle: 'B', routeRef: targetRef, element: createElement('div') },
        }),
      ],
    });

    const app = createApp({
      plugins: [pluginB],
      routeBindings: { [externalRef.id]: targetRef },
    });

    expect(app.routeResolver.resolve(externalRef)).toBe('/b-page');
  });

  it('provides isolated MemoryStorageApi and error-isolated EventBusApi', async () => {
    const storage = new MemoryStorageApi();
    const bucketA = storage.forBucket('a');
    const bucketB = storage.forBucket('b');
    const observed: Array<string | undefined> = [];
    const unsub = bucketA.observe<string>('k', (v) => observed.push(v));
    await bucketA.set('k', 'hello');
    expect(await bucketB.get('k')).toBeUndefined();
    expect(observed).toEqual([undefined, 'hello']);
    unsub();

    const app = createApp({
      plugins: [],
      apis: [createApiFactory(storageApiRef, storage)],
    });
    const bus = app.apis.get(eventBusApiRef)!;
    const okSpy = vi.fn();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    bus.on('topic', () => {
      throw new Error('listener boom');
    });
    bus.on('topic', okSpy);
    bus.emit('topic', { n: 1 });
    expect(okSpy).toHaveBeenCalledWith({ n: 1 });
    errSpy.mockRestore();
  });

  it('loads, validates, persists, toggles, and uninstalls runtime browser ESM plugins', async () => {
    installRuntimeBridge();
    const storage = new MemoryStorageApi();
    const runtimeApi = new DefaultRuntimePluginApi(storage, new Set(['welcome']));

    const validCode = `
      const { React, sdk } = globalThis.__PLUGIN_WEB_RUNTIME__;
      const ref = sdk.createRouteRef({ id: 'hello-esm.main' });
      export default sdk.createFrontendPlugin({
        id: 'hello-esm',
        extensions: [
          sdk.PageBlueprint.make({
            name: 'main',
            params: { defaultPath: '/hello-esm', defaultTitle: 'Hello ESM', routeRef: ref, element: React.createElement('div', null, 'Runtime Hello') },
          }),
          sdk.NavItemBlueprint.make({ name: 'nav', params: { routeRef: ref, title: 'Hello ESM' } }),
        ],
      });
    `;

    const loaded = await loadRuntimePluginFromCode(validCode);
    expect(loaded.id).toBe('hello-esm');

    // Rejects invalid URL schemes
    await expect(loadRuntimePluginFromUrl('javascript:alert(1)')).rejects.toThrow(/https?:\/\//i);

    // Install via DefaultRuntimePluginApi
    const entry = await runtimeApi.installFromCode(validCode);
    expect(entry.id).toBe('hello-esm');
    expect(entry.enabled).toBe(true);
    expect(runtimeApi.getLoadedPlugins()).toHaveLength(1);

    // Persists across a fresh runtimeApi instance
    const restored = new DefaultRuntimePluginApi(storage, new Set(['welcome']));
    const plugins = await restored.restoreAll();
    expect(plugins.map((p) => p.id)).toEqual(['hello-esm']);

    // Toggle off & uninstall
    await restored.toggle('hello-esm');
    expect(restored.getLoadedPlugins()).toHaveLength(0);
    await restored.uninstall('hello-esm');
    expect(await restored.list()).toHaveLength(0);
  });
});
