import type {
  ApiHolder,
  ApiRef,
  AnyApiFactory,
} from '@plugin-web/frontend-plugin-api';

/**
 * Dependency-injection container. Lazily instantiates factories, resolves transitive
 * dependencies, detects cycles, and allows overrides (last registered wins).
 *
 * @public
 */
export class ApiRegistry implements ApiHolder {
  private readonly factories = new Map<string, AnyApiFactory>();
  private readonly instances = new Map<string, unknown>();
  private readonly resolving = new Set<string>();

  static from(factories: Iterable<AnyApiFactory>): ApiRegistry {
    const reg = new ApiRegistry();
    for (const f of factories) reg.register(f);
    return reg;
  }

  /** Register or override an API factory. Clears any cached instance for the same ref. */
  register(factory: AnyApiFactory): this {
    this.factories.set(factory.ref.id, factory);
    this.instances.delete(factory.ref.id);
    return this;
  }

  /** Direct value override — convenient for tests and the harness. */
  set<T>(ref: ApiRef<T>, impl: T): this {
    this.instances.set(ref.id, impl);
    return this;
  }

  has(ref: ApiRef<unknown>): boolean {
    return this.instances.has(ref.id) || this.factories.has(ref.id);
  }

  ids(): string[] {
    return Array.from(new Set([...this.factories.keys(), ...this.instances.keys()])).sort();
  }

  get<T>(ref: ApiRef<T>): T | undefined {
    if (this.instances.has(ref.id)) {
      return this.instances.get(ref.id) as T;
    }
    const factory = this.factories.get(ref.id);
    if (!factory) return undefined;

    if (this.resolving.has(ref.id)) {
      const chain = [...this.resolving, ref.id].join(' -> ');
      throw new Error(`Circular API dependency detected: ${chain}`);
    }

    this.resolving.add(ref.id);
    try {
      const resolvedDeps: Record<string, unknown> = {};
      for (const [depKey, depRef] of Object.entries(factory.deps)) {
        const depImpl = this.get(depRef as ApiRef<unknown>);
        if (depImpl === undefined) {
          throw new Error(
            `API "${ref.id}" depends on "${(depRef as ApiRef<unknown>).id}" (key "${depKey}"), which is not registered`,
          );
        }
        resolvedDeps[depKey] = depImpl;
      }
      const instance = factory.factory(resolvedDeps);
      this.instances.set(ref.id, instance);
      return instance as T;
    } finally {
      this.resolving.delete(ref.id);
    }
  }
}
