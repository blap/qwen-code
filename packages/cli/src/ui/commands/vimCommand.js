/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { CommandKind } from './types.ts';
import { t } from '../../i18n/index.ts';
export const vimCommand = {
    name: 'vim',
    get description() {
        return t('toggle vim mode on/off');
    },
    kind: CommandKind.BUILT_IN,
    action: async (context, _args) => {
        const newVimState = await context.ui.toggleVimEnabled();
        const message = newVimState
            ? 'Entered Vim mode. Run /vim again to exit.'
            : 'Exited Vim mode.';
        return {
            type: 'message',
            messageType: 'info',
            content: message,
        };
    },
};
//# sourceMappingURL=vimCommand.js.map