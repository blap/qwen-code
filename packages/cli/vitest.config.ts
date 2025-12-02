/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/// <reference types="vitest" />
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
    include: ['**/*.{test,spec}.?(c|m)[jt]s?(x)', 'config.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/cypress/**', '**/*.map', '**/*.sb', '**/*.toml'],
    environment: 'node',
    globals: true,
    reporters: ['default', 'junit'],
    silent: true,
    outputFile: {
      junit: 'junit.xml',
    },
    setupFiles: ['./test-setup.ts'], // Include local setup
    coverage: {
      enabled: true,
      provider: 'v8',
      reportsDirectory: './coverage',
      include: ['src/**/*'],
      exclude: ['**/*.md', '**/README.md', '**/package.json', '**/*.map', '**/*.sb', '**/*.toml'],
      reporter: [
        ['text', { file: 'full-text-summary.txt' }],
        'html',
        'json',
        'lcov',
        'cobertura',
        ['json-summary', { outputFile: 'coverage-summary.json' }],
      ],
    },
    poolOptions: {
      threads: {
        minThreads: 8,
        maxThreads: 16,
      },
    },
    server: {
      deps: {
        inline: [/@google\/gemini-cli-core/],
      },
    },
  },
});
