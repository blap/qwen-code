/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */
import { CommandKind } from './types.ts';
import { getAvailableModelsForAuthType } from '../models/availableModels.ts';
import { t } from '../../i18n/index.ts';
export const modelCommand = {
    name: 'model',
    get description() {
        return t('Switch the model for this session');
    },
    kind: CommandKind.BUILT_IN,
    action: async (context) => {
        const { services } = context;
        const { config } = services;
        if (!config) {
            return {
                type: 'message',
                messageType: 'error',
                content: 'Configuration not available.',
            };
        }
        const contentGeneratorConfig = config.getContentGeneratorConfig();
        if (!contentGeneratorConfig) {
            return {
                type: 'message',
                messageType: 'error',
                content: t('Content generator configuration not available.'),
            };
        }
        const authType = contentGeneratorConfig.authType;
        if (!authType) {
            return {
                type: 'message',
                messageType: 'error',
                content: t('Authentication type not available.'),
            };
        }
        const availableModels = getAvailableModelsForAuthType(authType);
        if (availableModels.length === 0) {
            return {
                type: 'message',
                messageType: 'error',
                content: t('No models available for the current authentication type ({{authType}}).', {
                    authType,
                }),
            };
        }
        // Trigger model selection dialog
        return {
            type: 'dialog',
            dialog: 'model',
        };
    },
};
//# sourceMappingURL=modelCommand.js.map