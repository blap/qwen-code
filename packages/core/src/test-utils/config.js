/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { Config } from '..configconfig.ts';
/**
 * Default parameters used for {@link FAKE_CONFIG}
 */
export const DEFAULT_CONFIG_PARAMETERS = {
    usageStatisticsEnabled: true,
    debugMode: false,
    sessionId: 'test-session-id',
    proxy: undefined,
    model: 'qwen-9001-super-duper',
    targetDir: '/',
    cwd: '/',
};
/**
 * Produces a config.  Default paramters are set to
 * {@link DEFAULT_CONFIG_PARAMETERS}, optionally, fields can be specified to
 * override those defaults.
 */
export function makeFakeConfig(config = {
    ...DEFAULT_CONFIG_PARAMETERS,
}) {
    return new Config({
        ...DEFAULT_CONFIG_PARAMETERS,
        ...config,
    });
}
//# sourceMappingURL=config.js.map