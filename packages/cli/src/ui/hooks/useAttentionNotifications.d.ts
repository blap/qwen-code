/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */
import type { StreamingState } from '../types.js';
export declare const LONG_TASK_NOTIFICATION_THRESHOLD_SECONDS = 20;
interface UseAttentionNotificationsOptions {
    isFocused: boolean;
    streamingState: StreamingState;
    elapsedTime: number;
}
export declare const useAttentionNotifications: ({ isFocused, streamingState, elapsedTime, }: UseAttentionNotificationsOptions) => void;
export {};
