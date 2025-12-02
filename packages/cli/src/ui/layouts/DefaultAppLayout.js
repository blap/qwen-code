import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Box } from 'ink';
import { Notifications } from '../components/Notifications.tsx';
import { MainContent } from '../components/MainContent.tsx';
import { DialogManager } from '../components/DialogManager.tsx';
import { Composer } from '../components/Composer.tsx';
import { ExitWarning } from '../components/ExitWarning.tsx';
import { useUIState } from '../contexts/UIStateContext.tsx';
export const DefaultAppLayout = ({ width = '90%', }) => {
    const uiState = useUIState();
    return (_jsxs(Box, { flexDirection: "column", width: width, children: [_jsx(MainContent, {}), _jsxs(Box, { flexDirection: "column", ref: uiState.mainControlsRef, children: [_jsx(Notifications, {}), uiState.dialogsVisible ? (_jsx(DialogManager, { terminalWidth: uiState.terminalWidth, addItem: uiState.historyManager.addItem })) : (_jsx(Composer, {})), _jsx(ExitWarning, {})] })] }));
};
//# sourceMappingURL=DefaultAppLayout.js.map