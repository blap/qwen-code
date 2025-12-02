/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

  // TypeScript provides type checking
import { Box, Text } from 'ink';
import { IdeIntegrationNudge } from '../IdeIntegrationNudge.tsx';
import { LoopDetectionConfirmation } from './LoopDetectionConfirmation.tsx';
import { FolderTrustDialog } from './FolderTrustDialog.tsx';
import { ShellConfirmationDialog } from './ShellConfirmationDialog.tsx';
import { ConsentPrompt } from './ConsentPrompt.tsx';
import { ThemeDialog } from './ThemeDialog.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import { QwenOAuthProgress } from './QwenOAuthProgress.tsx';
import { AuthDialog } from '../auth/AuthDialog.tsx';
import { OpenAIKeyPrompt } from './OpenAIKeyPrompt.tsx';
import { EditorSettingsDialog } from './EditorSettingsDialog.tsx';
import { WorkspaceMigrationDialog } from './WorkspaceMigrationDialog.tsx';
import { ProQuotaDialog } from './ProQuotaDialog.tsx';
import { PermissionsModifyTrustDialog } from './PermissionsModifyTrustDialog.tsx';
import { ModelDialog } from './ModelDialog.tsx';
import { ApprovalModeDialog } from './ApprovalModeDialog.tsx';
import { theme } from '../semantic-colors.ts';
import { useUIState } from '../contexts/UIStateContext.tsx';
import { useUIActions } from '../contexts/UIActionsContext.tsx';
import { useConfig } from '../contexts/ConfigContext.tsx';
import { useSettings } from '../contexts/SettingsContext.tsx';
import { SettingScope } from '../../config/settings.ts';
import { AuthState } from '../types.ts';
import { AuthType } from '@qwen-code/qwen-code-core';
import process from 'node:process';
import { type UseHistoryManagerReturn } from '../hooks/useHistoryManager.ts';
import { IdeTrustChangeDialog } from './IdeTrustChangeDialog.tsx';
import { WelcomeBackDialog } from './WelcomeBackDialog.tsx';
import { ModelSwitchDialog } from './ModelSwitchDialog.tsx';
import { AgentCreationWizard } from './subagents/create/AgentCreationWizard.tsx';
import { AgentsManagerDialog } from './subagents/manage/AgentsManagerDialog.tsx';
import {
  QuitConfirmationDialog,
  QuitChoice,
} from './QuitConfirmationDialog.tsx';

interface DialogManagerProps {
  addItem: UseHistoryManagerReturn['addItem'];
  terminalWidth: number;
}

// Props for DialogManager
export const DialogManager = ({
  addItem,
  terminalWidth,
}: DialogManagerProps) => {
  const config = useConfig();
  const settings = useSettings();

  const uiState = useUIState();
  const uiActions = useUIActions();
  const { constrainHeight, terminalHeight, staticExtraHeight, mainAreaWidth } =
    uiState;

  const getDefaultOpenAIConfig = () => {
    const fromSettings = settings.merged.security?.auth;
    const modelSettings = settings.merged.model;
    return {
      apiKey: fromSettings?.apiKey || process.env['OPENAI_API_KEY'] || '',
      baseUrl: fromSettings?.baseUrl || process.env['OPENAI_BASE_URL'] || '',
      model: modelSettings?.name || process.env['OPENAI_MODEL'] || '',
    };
  };

  if (uiState.showWelcomeBackDialog && uiState.welcomeBackInfo?.hasHistory) {
    return (
      <WelcomeBackDialog
        welcomeBackInfo={uiState.welcomeBackInfo}
        onSelect={uiActions.handleWelcomeBackSelection}
        onClose={uiActions.handleWelcomeBackClose}
      />
    );
  }
  if (uiState.showIdeRestartPrompt) {
    return <IdeTrustChangeDialog reason={uiState.ideTrustRestartReason} />;
  }
  if (uiState.showWorkspaceMigrationDialog) {
    return (
      <WorkspaceMigrationDialog
        workspaceExtensions={uiState.workspaceExtensions}
        onOpen={uiActions.onWorkspaceMigrationDialogOpen}
        onClose={uiActions.onWorkspaceMigrationDialogClose}
      />
    );
  }
  if (uiState.proQuotaRequest) {
    return (
      <ProQuotaDialog
        failedModel={uiState.proQuotaRequest.failedModel}
        fallbackModel={uiState.proQuotaRequest.fallbackModel}
        onChoice={uiActions.handleProQuotaChoice}
      />
    );
  }
  if (uiState.shouldShowIdePrompt) {
    return (
      <IdeIntegrationNudge
        ide={uiState.currentIDE!}
        onComplete={uiActions.handleIdePromptComplete}
      />
    );
  }
  if (uiState.isFolderTrustDialogOpen) {
    return (
      <FolderTrustDialog
        onSelect={uiActions.handleFolderTrustSelect}
        isRestarting={uiState.isRestarting}
      />
    );
  }
  if (uiState.shellConfirmationRequest) {
    return (
      <ShellConfirmationDialog request={uiState.shellConfirmationRequest} />
    );
  }
  if (uiState.loopDetectionConfirmationRequest) {
    return (
      <LoopDetectionConfirmation
        onComplete={uiState.loopDetectionConfirmationRequest.onComplete}
      />
    );
  }
  if (uiState.quitConfirmationRequest) {
    return (
      <QuitConfirmationDialog
        onSelect={(choice: QuitChoice) => {
          if (choice === QuitChoice.CANCEL) {
            uiState.quitConfirmationRequest?.onConfirm(false, 'cancel');
          } else if (choice === QuitChoice.QUIT) {
            uiState.quitConfirmationRequest?.onConfirm(true, 'quit');
          } else if (choice === QuitChoice.SAVE_AND_QUIT) {
            uiState.quitConfirmationRequest?.onConfirm(true, 'save_and_quit');
          } else if (choice === QuitChoice.SUMMARY_AND_QUIT) {
            uiState.quitConfirmationRequest?.onConfirm(
              true,
              'summary_and_quit',
            );
          }
        }}
      />
    );
  }
  if (uiState.confirmationRequest) {
    return (
      <ConsentPrompt
        prompt={uiState.confirmationRequest.prompt}
        onConfirm={uiState.confirmationRequest.onConfirm}
        terminalWidth={terminalWidth}
      />
    );
  }
  if (uiState.confirmUpdateExtensionRequests.length > 0) {
    const request = uiState.confirmUpdateExtensionRequests[0];
    return (
      <ConsentPrompt
        prompt={request.prompt}
        onConfirm={request.onConfirm}
        terminalWidth={terminalWidth}
      />
    );
  }
  if (uiState.isThemeDialogOpen) {
    return (
      <Box flexDirection="column">
        {uiState.themeError && (
          <Box marginBottom={1}>
            <Text color={theme.status.error}>{uiState.themeError}</Text>
          </Box>
        )}
        <ThemeDialog
          onSelect={uiActions.handleThemeSelect}
          onHighlight={uiActions.handleThemeHighlight}
          settings={settings}
          availableTerminalHeight={
            constrainHeight ? terminalHeight - staticExtraHeight : undefined
          }
          terminalWidth={mainAreaWidth}
        />
      </Box>
    );
  }
  if (uiState.isSettingsDialogOpen) {
    return (
      <Box flexDirection="column">
        <SettingsDialog
          settings={settings}
          onSelect={() => uiActions.closeSettingsDialog()}
          onRestartRequest={() => process.exit(0)}
          availableTerminalHeight={terminalHeight - staticExtraHeight}
          config={config}
        />
      </Box>
    );
  }
  if (uiState.isApprovalModeDialogOpen) {
    const currentMode = config.getApprovalMode();
    return (
      <Box flexDirection="column">
        <ApprovalModeDialog
          settings={settings}
          currentMode={currentMode}
          onSelect={uiActions.handleApprovalModeSelect}
          availableTerminalHeight={
            constrainHeight ? terminalHeight - staticExtraHeight : undefined
          }
        />
      </Box>
    );
  }
  if (uiState.isModelDialogOpen) {
    return <ModelDialog onClose={uiActions.closeModelDialog} />;
  }
  if (uiState.isVisionSwitchDialogOpen) {
    return <ModelSwitchDialog onSelect={uiActions.handleVisionSwitchSelect} />;
  }

  if (uiState.isAuthDialogOpen || uiState.authError) {
    return (
      <Box flexDirection="column">
        <AuthDialog />
      </Box>
    );
  }

  if (uiState.isAuthenticating) {
    if (uiState.pendingAuthType === AuthType.USE_OPENAI) {
      const defaults = getDefaultOpenAIConfig();
      return (
        <OpenAIKeyPrompt
          onSubmit={(apiKey, baseUrl, model) => {
            uiActions.handleAuthSelect(AuthType.USE_OPENAI, SettingScope.User, {
              apiKey,
              baseUrl,
              model,
            });
          }}
          onCancel={() => {
            uiActions.cancelAuthentication();
            uiActions.setAuthState(AuthState.Updating);
          }}
          defaultApiKey={defaults.apiKey}
          defaultBaseUrl={defaults.baseUrl}
          defaultModel={defaults.model}
        />
      );
    }

    if (uiState.pendingAuthType === AuthType.QWEN_OAUTH) {
      return (
        <QwenOAuthProgress
          deviceAuth={uiState.qwenAuthState.deviceAuth || undefined}
          authStatus={uiState.qwenAuthState.authStatus}
          authMessage={uiState.qwenAuthState.authMessage}
          onTimeout={() => {
            uiActions.onAuthError('Qwen OAuth authentication timed out.');
            uiActions.cancelAuthentication();
            uiActions.setAuthState(AuthState.Updating);
          }}
          onCancel={() => {
            uiActions.cancelAuthentication();
            uiActions.setAuthState(AuthState.Updating);
          }}
        />
      );
    }
  }
  if (uiState.isEditorDialogOpen) {
    return (
      <Box flexDirection="column">
        {uiState.editorError && (
          <Box marginBottom={1}>
            <Text color={theme.status.error}>{uiState.editorError}</Text>
          </Box>
        )}
        <EditorSettingsDialog
          onSelect={uiActions.handleEditorSelect}
          settings={settings}
          onExit={uiActions.exitEditorDialog}
        />
      </Box>
    );
  }
  if (uiState.isPermissionsDialogOpen) {
    return (
      <PermissionsModifyTrustDialog
        onExit={uiActions.closePermissionsDialog}
        addItem={addItem}
      />
    );
  }

  if (uiState.isSubagentCreateDialogOpen) {
    return (
      <AgentCreationWizard
        onClose={uiActions.closeSubagentCreateDialog}
        config={config}
      />
    );
  }

  if (uiState.isAgentsManagerDialogOpen) {
    return (
      <AgentsManagerDialog
        onClose={uiActions.closeAgentsManagerDialog}
        config={config}
      />
    );
  }

  return null;
};
