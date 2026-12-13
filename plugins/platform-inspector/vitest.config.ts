import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['../../scripts/vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.{test,spec}.{ts,tsx}'],
  },
});
