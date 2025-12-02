/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { CommandKind } from './types.ts';
import { MessageType } from '../types.ts';
import { t } from '../../i18n/index.ts';
export const helpCommand = {
    name: 'help',
    altNames: ['?'],
    kind: CommandKind.BUILT_IN,
    get description() {
        return t('for help on Qwen Code');
    },
    action: async (context) => {
        const helpItem = {
            type: MessageType.HELP,
            timestamp: new Date(),
        };
        context.ui.addItem(helpItem, Date.now());
    },
};
//# sourceMappingURL=helpCommand.js.map