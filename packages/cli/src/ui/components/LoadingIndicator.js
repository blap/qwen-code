import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Box, Text } from 'ink';
import PropTypes from 'prop-types';
import { theme } from '../semantic-colors.ts';
import { useStreamingContext } from '../contexts/StreamingContext.tsx';
import { StreamingState } from '../types.ts';
import { GeminiRespondingSpinner } from './GeminiRespondingSpinner.tsx';
import { formatDuration } from '../utils/formatters.ts';
import { useTerminalSize } from '../hooks/useTerminalSize.ts';
import { isNarrowWidth } from '../utils/isNarrowWidth.ts';
import { t } from '../../i18n/index.ts';
export const LoadingIndicator = ({ currentLoadingPhrase, elapsedTime, rightContent, thought, }) => {
    const streamingState = useStreamingContext();
    const { columns: terminalWidth } = useTerminalSize();
    const isNarrow = isNarrowWidth(terminalWidth);
    if (streamingState === StreamingState.Idle) {
        return null;
    }
    const primaryText = thought?.subject || currentLoadingPhrase;
    const cancelAndTimerContent = streamingState !== StreamingState.WaitingForConfirmation
        ? t('(esc to cancel, {{time}})', {
            time: elapsedTime < 60
                ? `${elapsedTime}s`
                : formatDuration(elapsedTime * 1000),
        })
        : null;
    return (_jsxs(Box, { paddingLeft: 0, flexDirection: "column", children: [_jsxs(Box, { width: "100%", flexDirection: isNarrow ? 'column' : 'row', alignItems: isNarrow ? 'flex-start' : 'center', children: [_jsxs(Box, { children: [_jsx(Box, { marginRight: 1, children: _jsx(GeminiRespondingSpinner, { nonRespondingDisplay: streamingState === StreamingState.WaitingForConfirmation
                                        ? '⠏'
                                        : '' }) }), primaryText && (_jsx(Text, { color: theme.text.accent, wrap: "truncate-end", children: primaryText })), !isNarrow && cancelAndTimerContent && (_jsxs(Text, { color: theme.text.secondary, children: [" ", cancelAndTimerContent] }))] }), !isNarrow && _jsx(Box, { flexGrow: 1 }), !isNarrow && rightContent && _jsx(Box, { children: rightContent })] }), isNarrow && cancelAndTimerContent && (_jsx(Box, { children: _jsx(Text, { color: theme.text.secondary, children: cancelAndTimerContent }) })), isNarrow && rightContent && _jsx(Box, { children: rightContent })] }));
};
LoadingIndicator.propTypes = {
    currentLoadingPhrase: PropTypes.string,
    elapsedTime: PropTypes.number.isRequired,
    rightContent: PropTypes.node,
    thought: PropTypes.shape({
        subject: PropTypes.string
    })
};
//# sourceMappingURL=LoadingIndicator.js.map