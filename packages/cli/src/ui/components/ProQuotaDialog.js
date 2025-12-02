import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Box, Text } from 'ink';
import { RadioButtonSelect } from './shared/RadioButtonSelect.tsx';
import { theme } from '../semantic-colors.ts';
import { t } from '../../i18n/index.ts';
export function ProQuotaDialog({ failedModel, fallbackModel, onChoice, }) {
    const items = [
        {
            label: t('Change auth (executes the /auth command)'),
            value: 'auth',
            key: 'auth',
        },
        {
            label: t('Continue with {{model}}', { model: fallbackModel }),
            value: 'continue',
            key: 'continue',
        },
    ];
    const handleSelect = (choice) => {
        onChoice(choice);
    };
    return (_jsxs(Box, { borderStyle: "round", flexDirection: "column", paddingX: 1, children: [_jsx(Text, { bold: true, color: theme.status.warning, children: t('Pro quota limit reached for {{model}}.', { model: failedModel }) }), _jsx(Box, { marginTop: 1, children: _jsx(RadioButtonSelect, { items: items, initialIndex: 1, onSelect: handleSelect }) })] }));
}
//# sourceMappingURL=ProQuotaDialog.js.map