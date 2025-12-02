import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect, useMemo } from 'react';
import { Box, Text } from 'ink';
import Spinner from 'ink-spinner';
import Link from 'ink-link';
import qrcode from 'qrcode-terminal';
import PropTypes from 'prop-types';
import { Colors } from '../colors.ts';
import { useKeypress } from '../hooks/useKeypress.ts';
import { t } from '../../i18n/index.ts';
/**
 * Static QR Code Display Component
 * Renders the QR code and URL once and doesn't re-render unless the URL changes
 */
function QrCodeDisplay({ verificationUrl, qrCodeData, }) {
    if (!qrCodeData) {
        return null;
    }
    return (_jsxs(Box, { borderStyle: "round", borderColor: Colors.AccentBlue, flexDirection: "column", padding: 1, width: "100%", children: [_jsx(Text, { bold: true, color: Colors.AccentBlue, children: t('Qwen OAuth Authentication') }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { children: t('Please visit this URL to authorize:') }) }), _jsx(Link, { url: verificationUrl, fallback: false, children: _jsx(Text, { color: Colors.AccentGreen, bold: true, children: verificationUrl }) }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { children: t('Or scan the QR code below:') }) }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { children: qrCodeData }) })] }));
}
/**
 * Dynamic Status Display Component
 * Shows the loading spinner, timer, and status messages
 */
function StatusDisplay({ timeRemaining, dots, }) {
    const formatTime = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    };
    return (_jsxs(Box, { borderStyle: "round", borderColor: Colors.AccentBlue, flexDirection: "column", padding: 1, width: "100%", children: [_jsx(Box, { marginTop: 1, children: _jsxs(Text, { children: [_jsx(Spinner, { type: "dots" }), " ", t('Waiting for authorization'), dots] }) }), _jsxs(Box, { marginTop: 1, justifyContent: "space-between", children: [_jsxs(Text, { color: Colors.Gray, children: [t('Time remaining:'), " ", formatTime(timeRemaining)] }), _jsx(Text, { color: Colors.AccentPurple, children: t('(Press ESC or CTRL+C to cancel)') })] })] }));
}
export function QwenOAuthProgress({ onTimeout, onCancel, deviceAuth, authStatus, authMessage, }) {
    const defaultTimeout = deviceAuth?.expires_in || 300; // Default 5 minutes
    const [timeRemaining, setTimeRemaining] = useState(defaultTimeout);
    const [dots, setDots] = useState('');
    const [qrCodeData, setQrCodeData] = useState(null);
    useKeypress((key) => {
        if (authStatus === 'timeout' || authStatus === 'error') {
            // Any key press in timeout or error state should trigger cancel to return to auth dialog
            onCancel();
        }
        else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
            onCancel();
        }
    }, { isActive: true });
    // Generate QR code once when device auth is available
    useEffect(() => {
        if (!deviceAuth?.verification_uri_complete) {
            return;
        }
        const generateQR = () => {
            try {
                qrcode.generate(deviceAuth.verification_uri_complete, { small: true }, (qrcode) => {
                    setQrCodeData(qrcode);
                });
            }
            catch (error) {
                console.error('Failed to generate QR code:', error);
                setQrCodeData(null);
            }
        };
        generateQR();
    }, [deviceAuth?.verification_uri_complete]);
    // Countdown timer
    useEffect(() => {
        const timer = setInterval(() => {
            setTimeRemaining((prev) => {
                if (prev <= 1) {
                    onTimeout();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [onTimeout]);
    // Animated dots
    useEffect(() => {
        const dotsTimer = setInterval(() => {
            setDots((prev) => {
                if (prev.length >= 3)
                    return '';
                return prev + '.';
            });
        }, 500);
        return () => clearInterval(dotsTimer);
    }, []);
    // Memoize the QR code display to prevent unnecessary re-renders
    const qrCodeDisplay = useMemo(() => {
        if (!deviceAuth?.verification_uri_complete)
            return null;
        return (_jsx(QrCodeDisplay, { verificationUrl: deviceAuth.verification_uri_complete, qrCodeData: qrCodeData }));
    }, [deviceAuth?.verification_uri_complete, qrCodeData]);
    // Handle timeout state
    if (authStatus === 'timeout') {
        return (_jsxs(Box, { borderStyle: "round", borderColor: Colors.AccentRed, flexDirection: "column", padding: 1, width: "100%", children: [_jsx(Text, { bold: true, color: Colors.AccentRed, children: t('Qwen OAuth Authentication Timeout') }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { children: authMessage ||
                            t('OAuth token expired (over {{seconds}} seconds). Please select authentication method again.', {
                                seconds: defaultTimeout.toString(),
                            }) }) }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { color: Colors.Gray, children: t('Press any key to return to authentication type selection.') }) })] }));
    }
    if (authStatus === 'error') {
        return (_jsxs(Box, { borderStyle: "round", borderColor: Colors.AccentRed, flexDirection: "column", padding: 1, width: "100%", children: [_jsx(Text, { bold: true, color: Colors.AccentRed, children: "Qwen OAuth Authentication Error" }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { children: authMessage ||
                            'An error occurred during authentication. Please try again.' }) }), _jsx(Box, { marginTop: 1, children: _jsx(Text, { color: Colors.Gray, children: "Press any key to return to authentication type selection." }) })] }));
    }
    // Show loading state when no device auth is available yet
    if (!deviceAuth) {
        return (_jsxs(Box, { borderStyle: "round", borderColor: Colors.Gray, flexDirection: "column", padding: 1, width: "100%", children: [_jsx(Box, { children: _jsxs(Text, { children: [_jsx(Spinner, { type: "dots" }), t('Waiting for Qwen OAuth authentication...')] }) }), _jsxs(Box, { marginTop: 1, justifyContent: "space-between", children: [_jsxs(Text, { color: Colors.Gray, children: [t('Time remaining:'), " ", Math.floor(timeRemaining / 60), ":", (timeRemaining % 60).toString().padStart(2, '0')] }), _jsx(Text, { color: Colors.AccentPurple, children: t('(Press ESC or CTRL+C to cancel)') })] })] }));
    }
    return (_jsxs(Box, { flexDirection: "column", width: "100%", children: [qrCodeDisplay, _jsx(StatusDisplay, { timeRemaining: timeRemaining, dots: dots })] }));
}
QwenOAuthProgress.propTypes = {
    onTimeout: PropTypes.func.isRequired,
    onCancel: PropTypes.func.isRequired,
    deviceAuth: PropTypes.shape({
        verification_uri_complete: PropTypes.string,
        expires_in: PropTypes.number
    }),
    authStatus: PropTypes.oneOf(['timeout', 'error', 'pending']),
    authMessage: PropTypes.string
};
QrCodeDisplay.propTypes = {
    verificationUrl: PropTypes.string,
    qrCodeData: PropTypes.string
};
StatusDisplay.propTypes = {
    timeRemaining: PropTypes.number.isRequired,
    dots: PropTypes.string.isRequired
};
//# sourceMappingURL=QwenOAuthProgress.js.map