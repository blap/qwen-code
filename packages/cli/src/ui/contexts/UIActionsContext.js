/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { createContext, useContext } from 'react';
import {} from '../hooks/useKeypress.ts';
import {} from '../IdeIntegrationNudge.tsx';
import {} from '../components/FolderTrustDialog.tsx';
import {} from '@qwen-code/qwen-code-core';
import {} from '../../config/settings.ts';
import {} from '../components/ModelSwitchDialog.tsx';
import {} from '../components/OpenAIKeyPrompt.tsx';
export const UIActionsContext = createContext(null);
export const useUIActions = () => {
    const context = useContext(UIActionsContext);
    if (!context) {
        throw new Error('useUIActions must be used within a UIActionsProvider');
    }
    return context;
};
//# sourceMappingURL=UIActionsContext.js.map