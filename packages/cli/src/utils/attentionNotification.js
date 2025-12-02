/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */
import process from 'node:process';
export var AttentionNotificationReason;
(function (AttentionNotificationReason) {
    AttentionNotificationReason["ToolApproval"] = "tool_approval";
    AttentionNotificationReason["LongTaskComplete"] = "long_task_complete";
})(AttentionNotificationReason || (AttentionNotificationReason = {}));
const TERMINAL_BELL = '\u0007';
/**
 * Grabs the user's attention by emitting the terminal bell character.
 * This causes the terminal to flash or play a sound, alerting the user
 * to check the CLI for important events.
 *
 * @returns true when the bell was successfully written to the terminal.
 */
export function notifyTerminalAttention(_reason, options = {}) {
    const stream = options.stream ?? process.stdout;
    if (!stream?.write || stream.isTTY === false) {
        return false;
    }
    try {
        stream.write(TERMINAL_BELL);
        return true;
    }
    catch (error) {
        console.warn('Failed to send terminal bell:', error);
        return false;
    }
}
//# sourceMappingURL=attentionNotification.js.map