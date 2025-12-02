/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { themeManager } from '../ui/themes/theme-manager.ts';
import {} from '../config/settings.ts';
import { t } from '../i18n/index.ts';
/**
 * Validates the configured theme.
 * @param settings The loaded application settings.
 * @returns An error message if the theme is not found, otherwise null.
 */
export function validateTheme(settings) {
    const effectiveTheme = settings.merged.ui?.theme;
    if (effectiveTheme && !themeManager.findThemeByName(effectiveTheme)) {
        return t('Theme "{{themeName}}" not found.', {
            themeName: effectiveTheme,
        });
    }
    return null;
}
//# sourceMappingURL=theme.js.map