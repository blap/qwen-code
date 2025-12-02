/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback } from 'react';
import { SettingScope } from '../../config/settings.ts';
/**
 * Hook that handles closing dialogs when Ctrl+C is pressed.
 * This mimics the ESC key behavior by calling the same handlers that ESC uses.
 * Returns true if a dialog was closed, false if no dialogs were open.
 */
export function useDialogClose(options) {
    const closeAnyOpenDialog = useCallback(() => {
        // Check each dialog in priority order and close using the same logic as ESC key
        if (options.isThemeDialogOpen) {
            // Mimic ESC behavior: onSelect(undefined, selectedScope) - keeps current theme
            options.handleThemeSelect(undefined, SettingScope.User);
            return true;
        }
        if (options.isApprovalModeDialogOpen) {
            // Mimic ESC behavior: onSelect(undefined, selectedScope) - keeps current mode
            options.handleApprovalModeSelect(undefined, SettingScope.User);
            return true;
        }
        if (options.isEditorDialogOpen) {
            // Mimic ESC behavior: call onExit() directly
            options.exitEditorDialog();
            return true;
        }
        if (options.isSettingsDialogOpen) {
            // Mimic ESC behavior: onSelect(undefined, selectedScope)
            options.closeSettingsDialog();
            return true;
        }
        if (options.isFolderTrustDialogOpen) {
            // FolderTrustDialog doesn't expose close function, but ESC would prevent exit
            // We follow the same pattern - prevent exit behavior
            return true;
        }
        if (options.showWelcomeBackDialog) {
            // WelcomeBack has its own close handler
            options.handleWelcomeBackClose();
            return true;
        }
        // Note: quitConfirmationRequest is NOT handled here anymore
        // It's handled specially in handleExit - ctrl+c in quit-confirm should exit immediately
        // No dialog was open
        return false;
    }, [options]);
    return { closeAnyOpenDialog };
}
//# sourceMappingURL=useDialogClose.js.map