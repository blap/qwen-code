/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  SlashCommand,
  CommandContext,
  OpenDialogActionReturn,
} from './types.ts';
import { CommandKind } from './types.ts';
import { t } from '../../i18n/index.ts';

export const approvalModeCommand: SlashCommand = {
  name: 'approval-mode',
  get description() {
    return t('View or change the approval mode for tool usage');
  },
  kind: CommandKind.BUILT_IN,
  action: async (
    _context: CommandContext,
    _args: string,
  ): Promise<OpenDialogActionReturn> => ({
    type: 'dialog',
    dialog: 'approval-mode',
  }),
};
