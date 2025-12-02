/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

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
    reporters: ['default', 'junit'],
    silent: true,
    setupFiles: ['../../test-setup.ts', './test-setup.ts'], // Include both global and local setup
    outputFile: {
      junit: 'junit.xml',
    },
    coverage: {
      enabled: true,
      provider: 'v8',
      reportsDirectory: './coverage',
      include: ['src/**/*'],
      exclude: [
        '**/*.md',
        '**/README.md',
        '**/package.json',
        '**/*.map',
        '**/*.d.ts',
        '**/vendor/**',
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        '**/scripts/**',
        '**/test-utils/**'
      ],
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
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/*.md',
      '**/README.md',
      '**/package.json',
      '**/*.map',
      '**/*.sb',
      '**/*.toml'
    ],
  },
});
