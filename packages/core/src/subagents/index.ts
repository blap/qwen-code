/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview Subagents Phase 1 implementation - File-based configuration layer
 *
 * This module provides the foundation for the subagents feature by implementing
 * a file-based configuration system that builds on the existing SubAgentScope
 * runtime system. It includes:
 *
 * - Type definitions for file-based subagent configurations
 * - Validation system for configuration integrity
 * - Runtime conversion functions integrated into the manager
 * - Manager class for CRUD operations on subagent files
 *
 * The implementation follows the Markdown + YAML frontmatter format , with storage at both project and user levels.
 */

// Core types and interfaces
export type {
  SubagentConfig,
  SubagentLevel,
  SubagentRuntimeConfig,
  ValidationResult,
  ListSubagentsOptions,
  CreateSubagentOptions,
  SubagentErrorCode,
} from './types.ts';

export { SubagentError } from './types.ts';

// Built-in agents registry
export { BuiltinAgentRegistry } from './builtin-agents.ts';

// Validation system
export { SubagentValidator } from './validation.ts';

// Main management class
export { SubagentManager } from './subagent-manager.ts';

// Re-export existing runtime types for convenience
export type {
  PromptConfig,
  ModelConfig,
  RunConfig,
  ToolConfig,
  SubagentTerminateMode,
} from './types.ts';

export { SubAgentScope } from './subagent.ts';

// Event system for UI integration
export type {
  SubAgentEvent,
  SubAgentStartEvent,
  SubAgentRoundEvent,
  SubAgentStreamTextEvent,
  SubAgentToolCallEvent,
  SubAgentToolResultEvent,
  SubAgentFinishEvent,
  SubAgentErrorEvent,
  SubAgentApprovalRequestEvent,
} from './subagent-events.ts';

export { SubAgentEventEmitter, SubAgentEventType } from './subagent-events.ts';

// Statistics and formatting
export type {
  SubagentStatsSummary,
  ToolUsageStats,
} from './subagent-statistics.ts';
