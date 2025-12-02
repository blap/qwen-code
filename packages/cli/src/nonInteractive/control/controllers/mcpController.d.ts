/**
 * @license
 * Copyright 2025 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * MCP Controller
 *
 * Handles MCP-related control requests:
 * - mcp_message: Route MCP messages
 * - mcp_server_status: Return MCP server status
 */
import { BaseController } from './baseController.js';
import type { ControlRequestPayload } from '../../types.js';
export declare class MCPController extends BaseController {
    /**
     * Handle MCP control requests
     */
    protected handleRequestPayload(payload: ControlRequestPayload, _signal: AbortSignal): Promise<Record<string, unknown>>;
    /**
     * Handle mcp_message request
     *
     * Routes JSON-RPC messages to MCP servers
     */
    private handleMcpMessage;
    /**
     * Handle mcp_server_status request
     *
     * Returns status of registered MCP servers
     */
    private handleMcpStatus;
    /**
     * Get or create MCP client for a server
     *
     * Implements lazy connection and caching
     */
    private getOrCreateMcpClient;
    /**
     * Cleanup MCP clients
     */
    cleanup(): void;
}
