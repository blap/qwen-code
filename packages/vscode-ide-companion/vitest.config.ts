import { defineConfig } from 'vite';
import { defineConfig as defineVitestConfig } from 'vitest/config';

export default defineVitestConfig({
  ...defineConfig({
    resolve: {
      alias: {
        // Explicitly resolve the MCP SDK modules to avoid resolution conflicts
        '@modelcontextprotocol/sdk': '@modelcontextprotocol/sdk/index.js',
        '@modelcontextprotocol/sdk/client': '@modelcontextprotocol/sdk/client/index.js',
        '@modelcontextprotocol/sdk/server': '@modelcontextprotocol/sdk/server/index.js',
        '@modelcontextprotocol/sdk/shared': '@modelcontextprotocol/sdk/shared/index.js',
        '@modelcontextprotocol/sdk/types': '@modelcontextprotocol/sdk/types.js',
      },
    },
  }),
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/coverage/**', '**/*.md', '**/README.md', '**/package.json', '**/*.map', '**/*.sb', '**/*.toml'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'clover'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', '**/*.map'],
    },
  },
});
