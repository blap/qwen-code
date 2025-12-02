/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as vscode from 'vscode';
import { activate } from './extension.ts';
import { IDE_DEFINITIONS, detectIdeFromEnv, } from '@qwen-code/qwen-code-core/src/ide/detect-ide.js';
vi.mock('@qwen-code/qwen-code-core/src/ide/detect-ide.js', async () => {
    const actual = await vi.importActual('@qwen-code/qwen-code-core/src/ide/detect-ide.js');
    return {
        ...actual,
        detectIdeFromEnv: vi.fn(() => IDE_DEFINITIONS.vscode),
    };
});
vi.mock('vscode', () => ({
    window: {
        createOutputChannel: vi.fn(() => ({
            appendLine: vi.fn(),
        })),
        showInformationMessage: vi.fn(),
        createTerminal: vi.fn(() => ({
            show: vi.fn(),
            sendText: vi.fn(),
        })),
        onDidChangeActiveTextEditor: vi.fn(),
        activeTextEditor: undefined,
        tabGroups: {
            all: [],
            close: vi.fn(),
        },
        showTextDocument: vi.fn(),
        showWorkspaceFolderPick: vi.fn(),
    },
    workspace: {
        workspaceFolders: [],
        onDidCloseTextDocument: vi.fn(),
        registerTextDocumentContentProvider: vi.fn(),
        onDidChangeWorkspaceFolders: vi.fn(),
        onDidGrantWorkspaceTrust: vi.fn(),
    },
    commands: {
        registerCommand: vi.fn(),
        executeCommand: vi.fn(),
    },
    Uri: {
        joinPath: vi.fn(),
    },
    ExtensionMode: {
        Development: 1,
        Production: 2,
    },
    EventEmitter: class {
        event = vi.fn();
        fire = vi.fn();
        dispose = vi.fn();
    },
    extensions: {
        getExtension: vi.fn(),
    },
}));
describe('activate', () => {
    let context;
    beforeEach(() => {
        vi.mocked(vscode.window.showInformationMessage).mockResolvedValue(undefined);
        // Set up context with a global state that has a default mock for get
        const mockGlobalStateGet = vi.fn();
        context = {
            subscriptions: [],
            environmentVariableCollection: {
                replace: vi.fn(),
            },
            globalState: {
                get: mockGlobalStateGet,
                update: vi.fn(),
            },
            extensionUri: {
                fsPath: '/path/to/extension',
            },
            extension: {
                packageJSON: {
                    version: '1.1.0',
                },
            },
        };
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });
    it('should show the info message on first activation', async () => {
        const showInformationMessageMock = vi
            .mocked(vscode.window.showInformationMessage)
            .mockResolvedValue(undefined);
        vi.mocked(context.globalState.get).mockReturnValue(undefined);
        vi.mocked(vscode.extensions.getExtension).mockReturnValue({
            packageJSON: { version: '1.1.0' },
        });
        await activate(context);
        expect(showInformationMessageMock).toHaveBeenCalledWith('Qwen Code Companion extension successfully installed.');
    });
    it('should not show the info message on subsequent activations', async () => {
        // Mock fetch to return the same version so checkForUpdates doesn't trigger notifications
        vi.spyOn(global, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({
                results: [
                    {
                        extensions: [
                            {
                                versions: [{ version: '1.1.0' }],
                            },
                        ],
                    },
                ],
            }),
        });
        // Clear any previous mocks and set a new implementation that returns true for the installation key
        vi.clearAllMocks();
        const mockGlobalStateGet = context.globalState
            .get;
        mockGlobalStateGet.mockImplementation((key) => {
            if (key === 'qwenCodeInfoMessageShown') {
                return true; // Simulate that the message was already shown
            }
            return undefined;
        });
        vi.mocked(vscode.extensions.getExtension).mockReturnValue({
            packageJSON: { version: '1.1.0' },
        });
        await activate(context);
        expect(vscode.window.showInformationMessage).not.toHaveBeenCalled();
    });
    it('should register a handler for onDidGrantWorkspaceTrust', async () => {
        await activate(context);
        expect(vscode.workspace.onDidGrantWorkspaceTrust).toHaveBeenCalled();
    });
    it('should launch the Qwen Code when the user clicks the button', async () => {
        const showInformationMessageMock = vi
            .mocked(vscode.window.showInformationMessage)
            .mockResolvedValue('Run Qwen Code');
        vi.mocked(context.globalState.get).mockReturnValue(undefined);
        vi.mocked(vscode.extensions.getExtension).mockReturnValue({
            packageJSON: { version: '1.1.0' },
        });
        await activate(context);
        expect(showInformationMessageMock).toHaveBeenCalledWith('Qwen Code Companion extension successfully installed.');
    });
    describe('update notification', () => {
        beforeEach(() => {
            // Prevent the "installed" message from showing
            vi.mocked(context.globalState.get).mockReturnValue(true);
        });
        it('should show an update notification if a newer version is available', async () => {
            vi.spyOn(global, 'fetch').mockResolvedValue({
                ok: true,
                json: async () => ({
                    results: [
                        {
                            extensions: [
                                {
                                    versions: [{ version: '1.2.0' }],
                                },
                            ],
                        },
                    ],
                }),
            });
            const showInformationMessageMock = vi.mocked(vscode.window.showInformationMessage);
            await activate(context);
            expect(showInformationMessageMock).toHaveBeenCalledWith('A new version (1.2.0) of the Qwen Code Companion extension is available.', 'Update to latest version');
        });
        it('should not show an update notification if the version is the same', async () => {
            vi.spyOn(global, 'fetch').mockResolvedValue({
                ok: true,
                json: async () => ({
                    results: [
                        {
                            extensions: [
                                {
                                    versions: [{ version: '1.1.0' }],
                                },
                            ],
                        },
                    ],
                }),
            });
            // Clear any previous mocks and set a new implementation
            vi.clearAllMocks();
            const mockGlobalStateGet = context.globalState
                .get;
            mockGlobalStateGet.mockImplementation((key) => {
                if (key === 'qwenCodeInfoMessageShown') {
                    return true; // Simulate that the initial message was already shown
                }
                return undefined;
            });
            const showInformationMessageMock = vi.mocked(vscode.window.showInformationMessage);
            await activate(context);
            expect(showInformationMessageMock).not.toHaveBeenCalled();
        });
        it.each([
            {
                ide: IDE_DEFINITIONS.cloudshell,
            },
            { ide: IDE_DEFINITIONS.firebasestudio },
        ])('does not show the notification for $ide.name', async ({ ide }) => {
            // Mock fetch to return the same version so checkForUpdates doesn't trigger notifications
            vi.spyOn(global, 'fetch').mockResolvedValue({
                ok: true,
                json: async () => ({
                    results: [
                        {
                            extensions: [
                                {
                                    versions: [{ version: '1.1.0' }],
                                },
                            ],
                        },
                    ],
                }),
            });
            vi.mocked(detectIdeFromEnv).mockReturnValue(ide);
            // Clear any previous mocks and set a new implementation
            vi.clearAllMocks();
            const mockGlobalStateGet = context.globalState
                .get;
            mockGlobalStateGet.mockImplementation((key) => {
                if (key === 'qwenCodeInfoMessageShown') {
                    return true; // Simulate that the initial message was already shown
                }
                return undefined;
            });
            const showInformationMessageMock = vi.mocked(vscode.window.showInformationMessage);
            await activate(context);
            expect(showInformationMessageMock).not.toHaveBeenCalled();
        });
        it('should not show an update notification if the version is older', async () => {
            vi.spyOn(global, 'fetch').mockResolvedValue({
                ok: true,
                json: async () => ({
                    results: [
                        {
                            extensions: [
                                {
                                    versions: [{ version: '1.0.0' }],
                                },
                            ],
                        },
                    ],
                }),
            });
            // Clear any previous mocks and set a new implementation
            vi.clearAllMocks();
            const mockGlobalStateGet = context.globalState
                .get;
            mockGlobalStateGet.mockImplementation((key) => {
                if (key === 'qwenCodeInfoMessageShown') {
                    return true; // Simulate that the initial message was already shown
                }
                return undefined;
            });
            const showInformationMessageMock = vi.mocked(vscode.window.showInformationMessage);
            await activate(context);
            expect(showInformationMessageMock).not.toHaveBeenCalled();
        });
        it('should execute the install command when the user clicks "Update"', async () => {
            vi.spyOn(global, 'fetch').mockResolvedValue({
                ok: true,
                json: async () => ({
                    results: [
                        {
                            extensions: [
                                {
                                    versions: [{ version: '1.2.0' }],
                                },
                            ],
                        },
                    ],
                }),
            });
            vi.mocked(vscode.window.showInformationMessage).mockResolvedValue('Update to latest version');
            const executeCommandMock = vi.mocked(vscode.commands.executeCommand);
            await activate(context);
            // Wait for the promise from showInformationMessage.then() to resolve
            await new Promise(process.nextTick);
            expect(executeCommandMock).toHaveBeenCalledWith('workbench.extensions.installExtension', 'qwenlm.qwen-code-vscode-ide-companion');
        });
        it('should handle fetch errors gracefully', async () => {
            vi.spyOn(global, 'fetch').mockResolvedValue({
                ok: false,
                statusText: 'Internal Server Error',
            });
            // Clear any previous mocks and set a new implementation
            vi.clearAllMocks();
            const mockGlobalStateGet = context.globalState
                .get;
            mockGlobalStateGet.mockImplementation((key) => {
                if (key === 'qwenCodeInfoMessageShown') {
                    return true; // Simulate that the initial message was already shown
                }
                return undefined;
            });
            const showInformationMessageMock = vi.mocked(vscode.window.showInformationMessage);
            await activate(context);
            expect(showInformationMessageMock).not.toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=extension.test.js.map