import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Box, Text } from 'ink';
import { theme } from '../../semantic-colors.ts';
import {} from '../../types.ts';
import { MarkdownDisplay } from '../../utils/MarkdownDisplay.tsx';
import { t } from '../../../i18n/index.ts';
export const ToolsList = ({ tools, showDescriptions, terminalWidth, }) => (_jsxs(Box, { flexDirection: "column", marginBottom: 1, children: [_jsx(Text, { bold: true, color: theme.text.primary, children: t('Available Qwen Code CLI tools:') }), _jsx(Box, { height: 1 }), tools.length > 0 ? (tools.map((tool) => (_jsxs(Box, { flexDirection: "row", children: [_jsxs(Text, { color: theme.text.primary, children: ['  ', "- "] }), _jsxs(Box, { flexDirection: "column", children: [_jsxs(Text, { bold: true, color: theme.text.accent, children: [tool.displayName, showDescriptions ? ` (${tool.name})` : ''] }), showDescriptions && tool.description && (_jsx(MarkdownDisplay, { terminalWidth: terminalWidth, text: tool.description, isPending: false }))] })] }, tool.name)))) : (_jsxs(Text, { color: theme.text.primary, children: [" ", t('No tools available')] }))] }));
//# sourceMappingURL=ToolsList.js.map