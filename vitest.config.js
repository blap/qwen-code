import { defineConfig } from 'vitest/config';
export default defineConfig({
    test: {
        setupFiles: ['./test-setup.ts'],
        projects: [
            'packages/cli',
            'packages/core',
            'packages/vscode-ide-companion',
            'integration-tests',
            'scripts',
        ],
    },
});
//# sourceMappingURL=vitest.config.js.map