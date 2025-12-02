import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Text, Box } from 'ink';
import PropTypes from 'prop-types';
import { theme } from '../../semantic-colors.ts';
import { RenderInline } from '../../utils/InlineMarkdownRenderer.tsx';
export const InfoMessage = ({ text }) => {
    // Don't render anything if text is empty
    if (!text || text.trim() === '') {
        return null;
    }
    const prefix = 'ℹ ';
    const prefixWidth = prefix.length;
    return (_jsxs(Box, { flexDirection: "row", marginTop: 1, children: [_jsx(Box, { width: prefixWidth, children: _jsx(Text, { color: theme.status.warning, children: prefix }) }), _jsx(Box, { flexGrow: 1, children: _jsx(Text, { wrap: "wrap", color: theme.status.warning, children: _jsx(RenderInline, { text: text }) }) })] }));
};
InfoMessage.propTypes = {
    text: PropTypes.string.isRequired
};
//# sourceMappingURL=InfoMessage.js.map