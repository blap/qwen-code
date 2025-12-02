/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { describe, it, expect } from 'vitest';
import { Command, defaultKeyBindings } from './keyBindings.ts';
describe('keyBindings config', () => {
    describe('defaultKeyBindings', () => {
        it('should have bindings for all commands', () => {
            const commands = Object.values(Command);
            for (const command of commands) {
                expect(defaultKeyBindings[command]).toBeDefined();
                expect(Array.isArray(defaultKeyBindings[command])).toBe(true);
            }
        });
        it('should have valid key binding structures', () => {
            for (const [_, bindings] of Object.entries(defaultKeyBindings)) {
                for (const binding of bindings) {
                    // Each binding should have either key or sequence, but not both
                    const hasKey = binding.key !== undefined;
                    const hasSequence = binding.sequence !== undefined;
                    expect(hasKey || hasSequence).toBe(true);
                    expect(hasKey && hasSequence).toBe(false);
                    // Check modifier properties by collecting them first
                    const ctrlValue = binding.ctrl;
                    const shiftValue = binding.shift;
                    const commandValue = binding.command;
                    const pasteValue = binding.paste;
                    // Collect all values that need type checking
                    const valuesToCheck = [
                        { value: ctrlValue, name: 'ctrl' },
                        { value: shiftValue, name: 'shift' },
                        { value: commandValue, name: 'command' },
                        { value: pasteValue, name: 'paste' },
                    ].filter((item) => item.value !== undefined);
                    // Validate all collected values
                    for (const item of valuesToCheck) {
                        expect(typeof item.value).toBe('boolean');
                    }
                }
            }
        });
        it('should export all required types', () => {
            // Basic type checks
            expect(typeof Command.HOME).toBe('string');
            expect(typeof Command.END).toBe('string');
            // Config should be readonly
            const config = defaultKeyBindings;
            expect(config[Command.HOME]).toBeDefined();
        });
    });
});
//# sourceMappingURL=keyBindings.test.js.map