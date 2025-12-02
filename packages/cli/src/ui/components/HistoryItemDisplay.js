import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo } from 'react';
import { escapeAnsiCtrlCodes } from '../utils/textUtils.ts';
import { UserMessage } from './messages/UserMessage.tsx';
import { UserShellMessage } from './messages/UserShellMessage.tsx';
import { GeminiMessage } from './messages/GeminiMessage.tsx';
import { InfoMessage } from './messages/InfoMessage.tsx';
import { ErrorMessage } from './messages/ErrorMessage.tsx';
import { ToolGroupMessage } from './messages/ToolGroupMessage.tsx';
import { GeminiMessageContent } from './messages/GeminiMessageContent.tsx';
import { CompressionMessage } from './messages/CompressionMessage.tsx';
import { SummaryMessage } from './messages/SummaryMessage.tsx';
import { WarningMessage } from './messages/WarningMessage.tsx';
import { Box } from 'ink';
import { AboutBox } from './AboutBox.tsx';
import { StatsDisplay } from './StatsDisplay.tsx';
import { ModelStatsDisplay } from './ModelStatsDisplay.tsx';
import { ToolStatsDisplay } from './ToolStatsDisplay.tsx';
import { SessionSummaryDisplay } from './SessionSummaryDisplay.tsx';
import { Help } from './Help.tsx';
import { ExtensionsList } from './views/ExtensionsList.tsx';
import { getMCPServerStatus } from '@qwen-code/qwen-code-core';
import { ToolsList } from './views/ToolsList.tsx';
import { McpStatus } from './views/McpStatus.tsx';
const HistoryItemDisplayComponent = ({ item, availableTerminalHeight, terminalWidth, isPending, commands, isFocused = true, activeShellPtyId, embeddedShellFocused, availableTerminalHeightGemini, }) => {
    const itemForDisplay = useMemo(() => escapeAnsiCtrlCodes(item), [item]);
    return (_jsxs(Box, { flexDirection: "column", children: [itemForDisplay.type === 'user' && (_jsx(UserMessage, { text: itemForDisplay.text })), itemForDisplay.type === 'user_shell' && (_jsx(UserShellMessage, { text: itemForDisplay.text })), itemForDisplay.type === 'gemini' && (_jsx(GeminiMessage, { text: itemForDisplay.text, isPending: isPending, availableTerminalHeight: availableTerminalHeightGemini ?? availableTerminalHeight, terminalWidth: terminalWidth })), itemForDisplay.type === 'gemini_content' && (_jsx(GeminiMessageContent, { text: itemForDisplay.text, isPending: isPending, availableTerminalHeight: availableTerminalHeightGemini ?? availableTerminalHeight, terminalWidth: terminalWidth })), itemForDisplay.type === 'info' && (_jsx(InfoMessage, { text: itemForDisplay.text })), itemForDisplay.type === 'warning' && (_jsx(WarningMessage, { text: itemForDisplay.text })), itemForDisplay.type === 'error' && (_jsx(ErrorMessage, { text: itemForDisplay.text })), itemForDisplay.type === 'about' && (_jsx(AboutBox, { ...itemForDisplay.systemInfo })), itemForDisplay.type === 'help' && commands && (_jsx(Help, { commands: commands })), itemForDisplay.type === 'stats' && (_jsx(StatsDisplay, { duration: itemForDisplay.duration })), itemForDisplay.type === 'model_stats' && _jsx(ModelStatsDisplay, {}), itemForDisplay.type === 'tool_stats' && _jsx(ToolStatsDisplay, {}), itemForDisplay.type === 'quit' && (_jsx(SessionSummaryDisplay, { duration: itemForDisplay.duration })), itemForDisplay.type === 'quit_confirmation' && (_jsx(SessionSummaryDisplay, { duration: itemForDisplay.duration })), itemForDisplay.type === 'tool_group' && (_jsx(ToolGroupMessage, { toolCalls: itemForDisplay.tools, groupId: itemForDisplay.id, availableTerminalHeight: availableTerminalHeight, terminalWidth: terminalWidth, isFocused: isFocused, activeShellPtyId: activeShellPtyId, embeddedShellFocused: embeddedShellFocused })), itemForDisplay.type === 'compression' && (_jsx(CompressionMessage, { compression: itemForDisplay.compression })), item.type === 'summary' && _jsx(SummaryMessage, { summary: item.summary }), itemForDisplay.type === 'extensions_list' && _jsx(ExtensionsList, {}), itemForDisplay.type === 'tools_list' && (_jsx(ToolsList, { terminalWidth: terminalWidth, tools: itemForDisplay.tools, showDescriptions: itemForDisplay.showDescriptions })), itemForDisplay.type === 'mcp_status' && (_jsx(McpStatus, { ...itemForDisplay, serverStatus: getMCPServerStatus }))] }, itemForDisplay.id));
};
// Export alias for backward compatibility
export { HistoryItemDisplayComponent as HistoryItemDisplay };
//# sourceMappingURL=HistoryItemDisplay.js.map