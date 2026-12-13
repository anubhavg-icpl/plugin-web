import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import {
  createFrontendPlugin,
  createExtensionDataRef,
  createExtensionBlueprint,
  createExtensionInput,
  createApiRef,
  createApiFactory,
  createRouteRef,
  createExternalRouteRef,
  createConfigReader,
  PageBlueprint,
  NavItemBlueprint,
  ApiBlueprint,
  coreExtensionData,
} from '../src';

describe('@plugin-web/frontend-plugin-api', () => {
  it('namespaces extension ids inside createFrontendPlugin and rejects duplicates', () => {
    const p = createFrontendPlugin({
      id: 'demo',
      extensions: [
        PageBlueprint.make({
          name: 'home',
          params: { defaultPath: '/demo', defaultTitle: 'Demo', element: createElement('div') },
        }),
      ],
    });
    expect(p.extensions[0]?.id).toBe('demo/page/home');

    expect(() =>
      createFrontendPlugin({
        id: 'demo',
        extensions: [
          PageBlueprint.make({ name: 'dup', params: { defaultPath: '/a', defaultTitle: 'A', element: createElement('div') } }),
          PageBlueprint.make({ name: 'dup', params: { defaultPath: '/b', defaultTitle: 'B', element: createElement('div') } }),
        ],
      }),
    ).toThrow(/duplicate/i);
  });

  it('rejects invalid plugin ids', () => {
    expect(() => createFrontendPlugin({ id: 'bad id!', extensions: [] })).toThrow();
    expect(() => createFrontendPlugin({ id: 'empty', extensions: [] })).toThrow();
  });

  it('creates typed blueprints and resolves their outputs', () => {
    const labelRef = createExtensionDataRef<string>().with({ id: 'test.label' });
    const bp = createExtensionBlueprint<{ label: string }>({
      kind: 'badge',
      attachTo: { id: 'app/root', input: 'badges' },
      output: [labelRef],
      factory(params) {
        return [{ id: labelRef.id, value: params.label }];
      },
    });
    const ext = bp.make({ name: 'beta', params: { label: 'Beta' } });
    expect(ext.kind).toBe('badge');
    expect(ext.attachTo).toEqual({ id: 'app/root', input: 'badges' });
    const out = Array.from(
      ext.factory({
        node: { id: 'demo/badge/beta', spec: ext },
        config: {},
        inputs: {},
        apis: { get: () => undefined },
      }),
    );
    expect(out).toEqual([{ id: 'test.label', value: 'Beta' }]);
  });

  it('validates extension inputs', () => {
    const ref = createExtensionDataRef<number>().with({ id: 'n' });
    const input = createExtensionInput([ref], { singleton: true });
    expect(input.config.singleton).toBe(true);
    expect(() => createExtensionInput([])).toThrow();
  });

  it('creates ApiRefs and ApiFactories (value and lazy)', () => {
    const greetRef = createApiRef<{ greet(n: string): string }>({ id: 'test.greet' });
    const f1 = createApiFactory(greetRef, { greet: (n) => `hi ${n}` });
    expect(f1.factory({}).greet('world')).toBe('hi world');

    const nameRef = createApiRef<string>({ id: 'test.name' });
    const f2 = createApiFactory(greetRef, ({ name }) => ({ greet: (_n: string) => `hi ${name}` }), { name: nameRef });
    expect(f2.deps.name).toBe(nameRef);
    expect(f2.factory({ name: 'Ada' }).greet('')).toBe('hi Ada');
  });

  it('creates RouteRefs and ExternalRouteRefs', () => {
    const r = createRouteRef({ id: 'demo.home' });
    const e = createExternalRouteRef({ id: 'demo.docs' });
    expect(r.$$type).toBe('@plugin-web/RouteRef');
    expect(e.$$type).toBe('@plugin-web/ExternalRouteRef');
  });

  it('reads dotted paths from ConfigReader with type validation', () => {
    const cfg = createConfigReader({ app: { title: 'Test', port: 3000, debug: true, tags: ['a', 'b'] } });
    expect(cfg.getString('app.title')).toBe('Test');
    expect(cfg.getNumber('app.port')).toBe(3000);
    expect(cfg.getBoolean('app.debug')).toBe(true);
    expect(cfg.getStringArray('app.tags')).toEqual(['a', 'b']);
    expect(cfg.getOptionalString('app.missing')).toBeUndefined();
    expect(() => cfg.getString('app.port')).toThrow(/must be a string/);
    expect(cfg.subset('app').getString('title')).toBe('Test');
  });

  it('wires PageBlueprint + NavItemBlueprint + ApiBlueprint', () => {
    const r = createRouteRef({ id: 'p.home' });
    const nav = NavItemBlueprint.make({ name: 'main', params: { routeRef: r, title: 'Home', order: 1 } });
    expect(nav.attachTo).toEqual({ id: 'app/root', input: 'nav' });

    const apiRef = createApiRef<number>({ id: 'p.num' });
    const api = ApiBlueprint.make({ name: 'num', params: { factory: createApiFactory(apiRef, 42) } });
    expect(api.attachTo).toEqual({ id: 'app/root', input: 'apis' });
    expect(api.output).toContain(coreExtensionData.apiFactory);
  });
});
