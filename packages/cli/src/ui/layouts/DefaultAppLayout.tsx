/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';
import { Box } from 'ink';
import { Notifications } from '../components/Notifications.tsx';
import { MainContent } from '../components/MainContent.tsx';
import { DialogManager } from '../components/DialogManager.tsx';
import { Composer } from '../components/Composer.tsx';
import { ExitWarning } from '../components/ExitWarning.tsx';
import { useUIState } from '../contexts/UIStateContext.tsx';

export const DefaultAppLayout: React.FC<{ width?: string }> = ({
  width = '90%',
}) => {
  const uiState = useUIState();

  return (
    <Box flexDirection="column" width={width}>
      <MainContent />

      <Box flexDirection="column" ref={uiState.mainControlsRef}>
        <Notifications />

        {uiState.dialogsVisible ? (
          <DialogManager
            terminalWidth={uiState.terminalWidth}
            addItem={uiState.historyManager.addItem}
          />
        ) : (
          <Composer />
        )}

        <ExitWarning />
      </Box>
    </Box>
  );
};
