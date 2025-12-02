/**
 * @license
 * Copyright 2025 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Permission Controller
 *
 * Handles permission-related control requests:
 * - can_use_tool: Check if tool usage is allowed
 * - set_permission_mode: Change permission mode at runtime
 *
 * Abstracts all permission logic from the session manager to keep it clean.
 */
import type { ToolCallRequestInfo } from '@qwen-code/qwen-code-core';
import type { ControlRequestPayload, PermissionSuggestion } from '../../types.js';
import { BaseController } from './baseController.js';
export declare class PermissionController extends BaseController {
    private pendingOutgoingRequests;
    /**
     * Handle permission control requests
     */
    protected handleRequestPayload(payload: ControlRequestPayload, _signal: AbortSignal): Promise<Record<string, unknown>>;
    /**
     * Handle can_use_tool request
     *
     * Comprehensive permission evaluation based on:
     * - Permission mode (approval level)
     * - Tool registry validation
     * - Error handling with safe defaults
     */
    private handleCanUseTool;
    /**
     * Check permission mode for tool execution
     */
    private checkPermissionMode;
    /**
     * Check if tool exists in registry
     */
    private checkToolRegistry;
    /**
     * Handle set_permission_mode request
     *
     * Updates the permission mode in the context
     */
    private handleSetPermissionMode;
    /**
     * Build permission suggestions for tool confirmation UI
     *
     * This method creates UI suggestions based on tool confirmation details,
     * helping the host application present appropriate permission options.
     */
    buildPermissionSuggestions(confirmationDetails: unknown): PermissionSuggestion[] | null;
    /**
     * Check if a tool should be executed based on current permission settings
     *
     * This is a convenience method for direct tool execution checks without
     * going through the control request flow.
     */
    shouldAllowTool(toolRequest: ToolCallRequestInfo, confirmationDetails?: unknown): Promise<{
        allowed: boolean;
        message?: string;
        updatedArgs?: Record<string, unknown>;
    }>;
    /**
     * Get callback for monitoring tool calls and handling outgoing permission requests
     * This is passed to executeToolCall to hook into CoreToolScheduler updates
     */
    getToolCallUpdateCallback(): (toolCalls: unknown[]) => void;
    /**
     * Handle outgoing permission request
     *
     * Behavior depends on input format:
     * - stream-json mode: Send can_use_tool to SDK and await response
     * - Other modes: Check local approval mode and decide immediately
     */
    private handleOutgoingPermissionRequest;
}
