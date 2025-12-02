/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { CommandKind } from './types.ts';
import { MessageType } from '../types.ts';
import { getExtendedSystemInfo } from '../../utils/systemInfo.ts';
import { t } from '../../i18n/index.ts';
export const aboutCommand = {
    name: 'about',
    get description() {
        return t('show version info');
    },
    kind: CommandKind.BUILT_IN,
    action: async (context) => {
        const systemInfo = await getExtendedSystemInfo(context);
        const aboutItem = {
            type: MessageType.ABOUT,
            systemInfo,
        };
        context.ui.addItem(aboutItem, Date.now());
    },
};
//# sourceMappingURL=aboutCommand.js.map