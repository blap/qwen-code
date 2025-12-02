import { jsx as _jsx } from "react/jsx-runtime";
import { Text, useIsScreenReaderEnabled } from 'ink';
import Spinner from 'ink-spinner';
import PropTypes from 'prop-types';
import { useStreamingContext } from '../contexts/StreamingContext.tsx';
import { StreamingState } from '../types.ts';
import { SCREEN_READER_LOADING, SCREEN_READER_RESPONDING, } from '../textConstants.ts';
import { theme } from '../semantic-colors.ts';
export const GeminiRespondingSpinner = ({ nonRespondingDisplay, spinnerType = 'dots' }) => {
    const streamingState = useStreamingContext();
    const isScreenReaderEnabled = useIsScreenReaderEnabled();
    if (streamingState === StreamingState.Responding) {
        return (_jsx(GeminiSpinner, { spinnerType: spinnerType, altText: SCREEN_READER_RESPONDING }));
    }
    else if (nonRespondingDisplay) {
        return isScreenReaderEnabled ? (_jsx(Text, { children: SCREEN_READER_LOADING })) : (_jsx(Text, { color: theme.text.primary, children: nonRespondingDisplay }));
    }
    return null;
};
export const GeminiSpinner = ({ spinnerType = 'dots', altText, }) => {
    const isScreenReaderEnabled = useIsScreenReaderEnabled();
    return isScreenReaderEnabled ? (_jsx(Text, { children: altText })) : (_jsx(Text, { color: theme.text.primary, children: _jsx(Spinner, { type: spinnerType }) }));
};
GeminiRespondingSpinner.propTypes = {
    nonRespondingDisplay: PropTypes.string,
    spinnerType: PropTypes.string,
};
GeminiSpinner.propTypes = {
    spinnerType: PropTypes.string,
    altText: PropTypes.string.isRequired,
};
//# sourceMappingURL=GeminiRespondingSpinner.js.map