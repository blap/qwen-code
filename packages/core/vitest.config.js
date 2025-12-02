/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { defineConfig } from 'vitest/config';
export default defineConfig({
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
        exclude: [
            '**/node_modules/**',
            '**/dist/**',
            '**/coverage/**',
            '**/*.md',
            '**/README.md',
            '**/package.json',
        ],
    },
});
//# sourceMappingURL=vitest.config.js.map