/**
 * @license
 * Copyright 2025 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Stream JSON Runner with Session State Machine
 *
 * Handles stream-json input/output format with:
 * - Initialize handshake
 * - Message routing (control vs user messages)
 * - FIFO user message queue
 * - Sequential message processing
 * - Graceful shutdown
 */
import type { Config } from '@qwen-code/qwen-code-core';
/**
 * Entry point for stream-json mode
 *
 * @param config - Configuration object
 * @param input - Optional initial prompt input to process before reading from stream
 */
export declare function runNonInteractiveStreamJson(config: Config, input: string): Promise<void>;
