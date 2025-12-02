/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { IdeClient, IdeConnectionEvent, IdeConnectionType, logIdeConnection, } from '@qwen-code/qwen-code-core';
import { SettingScope } from '../config/settings.ts';
import { performInitialAuth } from './auth.ts';
import { validateTheme } from './theme.ts';
import { initializeI18n } from '../i18n/index.ts';
/**
 * Orchestrates the application's startup initialization.
 * This runs BEFORE the React UI is rendered.
 * @param config The application config.
 * @param settings The loaded application settings.
 * @returns The results of the initialization.
 */
export async function initializeApp(config, settings) {
    // Initialize i18n system
    const languageSetting = process.env['QWEN_CODE_LANG'] ||
        settings.merged.general?.language ||
        'auto';
    await initializeI18n(languageSetting);
    const authType = settings.merged.security?.auth?.selectedType;
    const authError = await performInitialAuth(config, authType);
    // Fallback to user select when initial authentication fails
    if (authError) {
        settings.setValue(SettingScope.User, 'security.auth.selectedType', undefined);
    }
    const themeError = validateTheme(settings);
    const shouldOpenAuthDialog = settings.merged.security?.auth?.selectedType === undefined || !!authError;
    if (config.getIdeMode()) {
        const ideClient = await IdeClient.getInstance();
        await ideClient.connect();
        logIdeConnection(config, new IdeConnectionEvent(IdeConnectionType.START));
    }
    return {
        authError,
        themeError,
        shouldOpenAuthDialog,
        geminiMdFileCount: config.getGeminiMdFileCount(),
    };
}
//# sourceMappingURL=initializer.js.map