/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OpenDialogActionReturn, SlashCommand } from './types.ts';
import { CommandKind } from './types.ts';
import { t } from '../../i18n/index.ts';

export const authCommand: SlashCommand = {
  name: 'auth',
  get description() {
    return t('change the auth method');
  },
  kind: CommandKind.BUILT_IN,
  action: (_context, _args): OpenDialogActionReturn => ({
    type: 'dialog',
    dialog: 'auth',
  }),
};
