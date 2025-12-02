import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Box } from 'ink';
import { Notifications } from '../components/Notifications.tsx';
import { MainContent } from '../components/MainContent.tsx';
import { DialogManager } from '../components/DialogManager.tsx';
import { Composer } from '../components/Composer.tsx';
import { Footer } from '../components/Footer.tsx';
import { ExitWarning } from '../components/ExitWarning.tsx';
import { useUIState } from '../contexts/UIStateContext.tsx';
export const ScreenReaderAppLayout = () => {
    const uiState = useUIState();
    return (_jsxs(Box, { flexDirection: "column", width: "90%", height: "100%", children: [_jsx(Notifications, {}), _jsx(Footer, {}), _jsx(Box, { flexGrow: 1, overflow: "hidden", children: _jsx(MainContent, {}) }), uiState.dialogsVisible ? (_jsx(DialogManager, { terminalWidth: uiState.terminalWidth, addItem: uiState.historyManager.addItem })) : (_jsx(Composer, {})), _jsx(ExitWarning, {})] }));
};
//# sourceMappingURL=ScreenReaderAppLayout.js.map