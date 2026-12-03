import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/core/**', 'src/cmc/**', 'src/live/**', 'src/syra/**', 'src/server/routes.ts', 'src/mcp/server.ts'],
      exclude: ['src/core/types.ts'],
      reporter: ['text', 'json-summary'],
      thresholds: { 'src/core/**': { lines: 85 }, 'src/cmc/**': { lines: 85 } },
    },
  },
});
