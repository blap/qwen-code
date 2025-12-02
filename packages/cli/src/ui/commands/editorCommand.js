/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { CommandKind, } from './types.ts';
import { t } from '../../i18n/index.ts';
export const editorCommand = {
    name: 'editor',
    get description() {
        return t('set external editor preference');
    },
    kind: CommandKind.BUILT_IN,
    action: () => ({
        type: 'dialog',
        dialog: 'editor',
    }),
};
//# sourceMappingURL=editorCommand.js.map