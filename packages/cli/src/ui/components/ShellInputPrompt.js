/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback } from 'react';
import PropTypes from 'prop-types';
import { useKeypress } from '../hooks/useKeypress.ts';
import { ShellExecutionService } from '@qwen-code/qwen-code-core';
import { keyToAnsi } from '../hooks/keyToAnsi.ts';
export const ShellInputPrompt = ({ activeShellPtyId, focus = true, }) => {
    const handleShellInputSubmit = useCallback((input) => {
        if (activeShellPtyId) {
            ShellExecutionService.writeToPty(activeShellPtyId, input);
        }
    }, [activeShellPtyId]);
    const handleInput = useCallback((key) => {
        if (!focus || !activeShellPtyId) {
            return;
        }
        if (key.ctrl && key.shift && key.name === 'up') {
            ShellExecutionService.scrollPty(activeShellPtyId, -1);
            return;
        }
        if (key.ctrl && key.shift && key.name === 'down') {
            ShellExecutionService.scrollPty(activeShellPtyId, 1);
            return;
        }
        const ansiSequence = keyToAnsi(key);
        if (ansiSequence) {
            handleShellInputSubmit(ansiSequence);
        }
    }, [focus, handleShellInputSubmit, activeShellPtyId]);
    useKeypress(handleInput, { isActive: focus });
    return null;
};
ShellInputPrompt.propTypes = {
    activeShellPtyId: PropTypes.number,
    focus: PropTypes.bool
};
//# sourceMappingURL=ShellInputPrompt.js.map