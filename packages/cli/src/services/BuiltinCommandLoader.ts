/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ICommandLoader } from './types.ts';
import type { SlashCommand } from '../ui/commands/types.ts';
import type { Config } from '@qwen-code/qwen-code-core';
import { aboutCommand } from '../ui/commands/aboutCommand.ts';
import { agentsCommand } from '../ui/commands/agentsCommand.ts';
import { approvalModeCommand } from '../ui/commands/approvalModeCommand.ts';
import { authCommand } from '../ui/commands/authCommand.ts';
import { bugCommand } from '../ui/commands/bugCommand.ts';
import { chatCommand } from '../ui/commands/chatCommand.ts';
import { clearCommand } from '../ui/commands/clearCommand.ts';
import { compressCommand } from '../ui/commands/compressCommand.ts';
import { copyCommand } from '../ui/commands/copyCommand.ts';
import { corgiCommand } from '../ui/commands/corgiCommand.ts';
import { docsCommand } from '../ui/commands/docsCommand.ts';
import { directoryCommand } from '../ui/commands/directoryCommand.tsx';
import { editorCommand } from '../ui/commands/editorCommand.ts';
import { extensionsCommand } from '../ui/commands/extensionsCommand.ts';
import { helpCommand } from '../ui/commands/helpCommand.ts';
import { ideCommand } from '../ui/commands/ideCommand.ts';
import { initCommand } from '../ui/commands/initCommand.ts';
import { languageCommand } from '../ui/commands/languageCommand.ts';
import { mcpCommand } from '../ui/commands/mcpCommand.ts';
import { memoryCommand } from '../ui/commands/memoryCommand.ts';
import { modelCommand } from '../ui/commands/modelCommand.ts';
import { permissionsCommand } from '../ui/commands/permissionsCommand.ts';
import { quitCommand, quitConfirmCommand } from '../ui/commands/quitCommand.ts';
import { restoreCommand } from '../ui/commands/restoreCommand.ts';
import { settingsCommand } from '../ui/commands/settingsCommand.ts';
import { statsCommand } from '../ui/commands/statsCommand.ts';
import { summaryCommand } from '../ui/commands/summaryCommand.ts';
import { terminalSetupCommand } from '../ui/commands/terminalSetupCommand.ts';
import { themeCommand } from '../ui/commands/themeCommand.ts';
import { toolsCommand } from '../ui/commands/toolsCommand.ts';
import { vimCommand } from '../ui/commands/vimCommand.ts';
import { setupGithubCommand } from '../ui/commands/setupGithubCommand.ts';

/**
 * Loads the core, hard-coded slash commands that are an integral part
 * of the Gemini CLI application.
 */
export class BuiltinCommandLoader implements ICommandLoader {
  constructor(private config: Config | null) {}

  /**
   * Gathers all raw built-in command definitions, injects dependencies where
   * needed (e.g., config) and filters out any that are not available.
   *
   * @param _signal An AbortSignal (unused for this synchronous loader).
   * @returns A promise that resolves to an array of `SlashCommand` objects.
   */
  async loadCommands(_signal: AbortSignal): Promise<SlashCommand[]> {
    const allDefinitions: Array<SlashCommand | null> = [
      aboutCommand,
      agentsCommand,
      approvalModeCommand,
      authCommand,
      bugCommand,
      chatCommand,
      clearCommand,
      compressCommand,
      copyCommand,
      corgiCommand,
      docsCommand,
      directoryCommand,
      editorCommand,
      extensionsCommand,
      helpCommand,
      await ideCommand(),
      initCommand,
      languageCommand,
      mcpCommand,
      memoryCommand,
      modelCommand,
      ...(this.config?.getFolderTrust() ? [permissionsCommand] : []),
      quitCommand,
      quitConfirmCommand,
      restoreCommand(this.config),
      statsCommand,
      summaryCommand,
      themeCommand,
      toolsCommand,
      settingsCommand,
      vimCommand,
      setupGithubCommand,
      terminalSetupCommand,
    ];

    return allDefinitions.filter((cmd): cmd is SlashCommand => cmd !== null);
  }
}
