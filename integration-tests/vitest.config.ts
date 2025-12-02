/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { defineConfig } from 'vite';
import { defineConfig as defineVitestConfig } from 'vitest/config';

const timeoutMinutes = Number(process.env['TB_TIMEOUT_MINUTES'] || '5');
const testTimeoutMs = timeoutMinutes * 60 * 1000;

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
    testTimeout: testTimeoutMs,
    globalSetup: './globalSetup.ts',
    reporters: ['default'],
    include: ['**/*.test.ts'],
    exclude: ['**/terminal-bench/*.test.ts', '**/node_modules/**', '**/dist/**', '**/coverage/**', '**/*.md', '**/README.md', '**/package.json', '**/*.map', '**/*.sb', '**/*.toml'],
    retry: 2,
    fileParallelism: true,
    coverage: {
      exclude: ['**/*.map'],
    },
  },
});
