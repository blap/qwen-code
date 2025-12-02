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
    setupFiles: ['./test-setup.ts'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/*.map',
      '**/*.md',
      '**/README.md',
      '**/package.json',
      '**/*.sb',
      '**/*.toml',
      '**/*.d.ts',
      '**/vendor/**',
      '**/scripts/**',
      '**/test-utils/**'
    ],
    coverage: {
      exclude: [
        '**/*.map',
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        '**/*.md',
        '**/README.md',
        '**/package.json',
        '**/*.sb',
        '**/*.toml',
        '**/*.d.ts',
        '**/vendor/**',
        '**/scripts/**',
        '**/test-utils/**'
      ]
    },
    projects: [
      'packages/cli',
      'packages/core',
      'packages/vscode-ide-companion',
      'integration-tests',
      'scripts',
    ],
  },
});
