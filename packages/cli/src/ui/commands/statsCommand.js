/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { MessageType } from '../types.ts';
import { formatDuration } from '../utils/formatters.ts';
import { CommandKind, } from './types.ts';
import { t } from '../../i18n/index.ts';
export const statsCommand = {
    name: 'stats',
    altNames: ['usage'],
    get description() {
        return t('check session stats. Usage: /stats [model|tools]');
    },
    kind: CommandKind.BUILT_IN,
    action: (context) => {
        const now = new Date();
        const { sessionStartTime } = context.session.stats;
        if (!sessionStartTime) {
            context.ui.addItem({
                type: MessageType.ERROR,
                text: t('Session start time is unavailable, cannot calculate stats.'),
            }, Date.now());
            return;
        }
        const wallDuration = now.getTime() - sessionStartTime.getTime();
        const statsItem = {
            type: MessageType.STATS,
            duration: formatDuration(wallDuration),
        };
        context.ui.addItem(statsItem, Date.now());
    },
    subCommands: [
        {
            name: 'model',
            get description() {
                return t('Show model-specific usage statistics.');
            },
            kind: CommandKind.BUILT_IN,
            action: (context) => {
                context.ui.addItem({
                    type: MessageType.MODEL_STATS,
                }, Date.now());
            },
        },
        {
            name: 'tools',
            get description() {
                return t('Show tool-specific usage statistics.');
            },
            kind: CommandKind.BUILT_IN,
            action: (context) => {
                context.ui.addItem({
                    type: MessageType.TOOL_STATS,
                }, Date.now());
            },
        },
    ],
};
//# sourceMappingURL=statsCommand.js.map