import { jsx as _jsx } from "react/jsx-runtime";
import { StatsDisplay } from './StatsDisplay.tsx';
import { t } from '../../../i18n/index.ts';
export const SessionSummaryDisplay = ({ duration, }) => (_jsx(StatsDisplay, { title: t('Agent powering down. Goodbye!'), duration: duration }));
//# sourceMappingURL=SessionSummaryDisplay.js.map