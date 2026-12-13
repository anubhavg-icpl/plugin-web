/**
 * Read-only dotted-path reader over a plain JSON config object.
 * Backstage-style `Config` surface, kept dependency-free.
 *
 * @public
 */
export interface ConfigReader {
  /** Read a string; throws if missing or not a string. */
  getString(key: string): string;
  getOptionalString(key: string): string | undefined;
  getNumber(key: string): number;
  getOptionalNumber(key: string): number | undefined;
  getBoolean(key: string): boolean;
  getOptionalBoolean(key: string): boolean | undefined;
  getStringArray(key: string): string[];
  getOptionalStringArray(key: string): string[] | undefined;
  get<T = unknown>(key: string): T;
  getOptional<T = unknown>(key: string): T | undefined;
  has(key: string): boolean;
  keys(): string[];
  /** Nested reader scoped at `key`. */
  subset(key: string): ConfigReader;
  /** Raw object. */
  toJSON(): Record<string, unknown>;
}

/** @public */
export function createConfigReader(input: unknown): ConfigReader {
  const root = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;

  const read = (key: string): unknown => {
    if (key === '') return root;
    let cur: unknown = root;
    for (const part of key.split('.')) {
      if (cur === null || typeof cur !== 'object') return undefined;
      cur = (cur as Record<string, unknown>)[part];
    }
    return cur;
  };

  const fail = (key: string, expected: string, got: unknown): never => {
    throw new Error(`Config key "${key}" must be ${expected}, got ${describe(got)}`);
  };

  const reader: ConfigReader = {
    getString(key) {
      const v = read(key);
      if (typeof v !== 'string') return fail(key, 'a string', v);
      return v;
    },
    getOptionalString(key) {
      const v = read(key);
      return typeof v === 'string' ? v : undefined;
    },
    getNumber(key) {
      const v = read(key);
      if (typeof v !== 'number' || Number.isNaN(v)) return fail(key, 'a number', v);
      return v;
    },
    getOptionalNumber(key) {
      const v = read(key);
      return typeof v === 'number' && !Number.isNaN(v) ? v : undefined;
    },
    getBoolean(key) {
      const v = read(key);
      if (typeof v !== 'boolean') return fail(key, 'a boolean', v);
      return v;
    },
    getOptionalBoolean(key) {
      const v = read(key);
      return typeof v === 'boolean' ? v : undefined;
    },
    getStringArray(key) {
      const v = read(key);
      if (!Array.isArray(v) || !v.every(i => typeof i === 'string')) return fail(key, 'a string array', v);
      return v as string[];
    },
    getOptionalStringArray(key) {
      const v = read(key);
      return Array.isArray(v) && v.every(i => typeof i === 'string') ? (v as string[]) : undefined;
    },
    get<T = unknown>(key: string): T {
      const v = read(key);
      if (v === undefined) fail(key, 'present', v);
      return v as T;
    },
    getOptional<T = unknown>(key: string): T | undefined {
      return read(key) as T | undefined;
    },
    has(key) {
      return read(key) !== undefined;
    },
    keys() {
      return Object.keys(root);
    },
    subset(key) {
      return createConfigReader(read(key));
    },
    toJSON() {
      return { ...root };
    },
  };
  return reader;
}

function describe(v: unknown) {
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'an array';
  return `a ${typeof v}`;
}
