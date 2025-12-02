/**
 * @license
 * Copyright 2025 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * System Controller
 *
 * Handles system-level control requests:
 * - initialize: Setup session and return system info
 * - interrupt: Cancel current operations
 * - set_model: Switch model (placeholder)
 */
import { BaseController } from './baseController.js';
import type { ControlRequestPayload } from '../../types.js';
export declare class SystemController extends BaseController {
    /**
     * Handle system control requests
     */
    protected handleRequestPayload(payload: ControlRequestPayload, _signal: AbortSignal): Promise<Record<string, unknown>>;
    /**
     * Handle initialize request
     *
     * Registers SDK MCP servers and returns capabilities
     */
    private handleInitialize;
    /**
     * Build control capabilities for initialize control response
     *
     * This method constructs the control capabilities object that indicates
     * what control features are available. It is used exclusively in the
     * initialize control response.
     */
    buildControlCapabilities(): Record<string, unknown>;
    /**
     * Handle interrupt request
     *
     * Triggers the interrupt callback to cancel current operations
     */
    private handleInterrupt;
    /**
     * Handle set_model request
     *
     * Implements actual model switching with validation and error handling
     */
    private handleSetModel;
    /**
     * Handle supported_commands request
     *
     * Returns list of supported control commands
     *
     * Note: This list should match the ControlRequestType enum in
     * packages/sdk/typescript/src/types/controlRequests.ts
     */
    private handleSupportedCommands;
}
