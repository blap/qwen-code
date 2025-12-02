/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { CommandKind } from './types.ts';
import { t } from '../../i18n/index.ts';
export const permissionsCommand = {
    name: 'permissions',
    get description() {
        return t('Manage folder trust settings');
    },
    kind: CommandKind.BUILT_IN,
    action: () => ({
        type: 'dialog',
        dialog: 'permissions',
    }),
};
//# sourceMappingURL=permissionsCommand.js.map