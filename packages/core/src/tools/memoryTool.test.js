/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MemoryTool, setGeminiMdFilename, getCurrentGeminiMdFilename, getAllGeminiMdFilenames, DEFAULT_CONTEXT_FILENAME, } from './memoryTool.ts';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { ToolConfirmationOutcome } from './tools.ts';
import { ToolErrorType } from './tool-error.ts';
// Mock dependencies
vi.mock(import('node:fs/promises'), async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        mkdir: vi.fn(),
        readFile: vi.fn(),
    };
});
vi.mock('fs', () => ({
    mkdirSync: vi.fn(),
}));
vi.mock('os');
const MEMORY_SECTION_HEADER = '## Qwen Added Memories';
describe('MemoryTool', () => {
    const mockAbortSignal = new AbortController().signal;
    const mockFsAdapter = {
        readFile: vi.fn(),
        writeFile: vi.fn(),
        mkdir: vi.fn(),
    };
    beforeEach(() => {
        vi.mocked(os.homedir).mockReturnValue(path.join('/mock', 'home'));
        mockFsAdapter.readFile.mockReset();
        mockFsAdapter.writeFile.mockReset().mockResolvedValue(undefined);
        mockFsAdapter.mkdir
            .mockReset()
            .mockResolvedValue(undefined);
    });
    afterEach(() => {
        vi.restoreAllMocks();
        // Reset GEMINI_MD_FILENAME to its original value after each test
        setGeminiMdFilename(DEFAULT_CONTEXT_FILENAME);
    });
    describe('setGeminiMdFilename', () => {
        it('should update currentGeminiMdFilename when a valid new name is provided', () => {
            const newName = 'CUSTOM_CONTEXT.md';
            setGeminiMdFilename(newName);
            expect(getCurrentGeminiMdFilename()).toBe(newName);
        });
        it('should not update currentGeminiMdFilename if the new name is empty or whitespace', () => {
            const initialName = getCurrentGeminiMdFilename(); // Get current before trying to change
            setGeminiMdFilename('  ');
            expect(getCurrentGeminiMdFilename()).toBe(initialName);
            setGeminiMdFilename('');
            expect(getCurrentGeminiMdFilename()).toBe(initialName);
        });
        it('should handle an array of filenames', () => {
            const newNames = ['CUSTOM_CONTEXT.md', 'ANOTHER_CONTEXT.md'];
            setGeminiMdFilename(newNames);
            expect(getCurrentGeminiMdFilename()).toBe('CUSTOM_CONTEXT.md');
            expect(getAllGeminiMdFilenames()).toEqual(newNames);
        });
    });
    describe('performAddMemoryEntry (static method)', () => {
        let testFilePath;
        beforeEach(() => {
            testFilePath = path.join(os.homedir(), '.qwen', DEFAULT_CONTEXT_FILENAME);
        });
        it('should create section and save a fact if file does not exist', async () => {
            mockFsAdapter.readFile.mockRejectedValue({ code: 'ENOENT' }); // Simulate file not found
            const fact = 'The sky is blue';
            await MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter);
            expect(mockFsAdapter.mkdir).toHaveBeenCalledWith(path.dirname(testFilePath), {
                recursive: true,
            });
            expect(mockFsAdapter.writeFile).toHaveBeenCalledOnce();
            const writeFileCall = mockFsAdapter.writeFile.mock.calls[0];
            expect(writeFileCall[0]).toBe(testFilePath);
            const expectedContent = `${MEMORY_SECTION_HEADER}\n- ${fact}\n`;
            expect(writeFileCall[1]).toBe(expectedContent);
            expect(writeFileCall[2]).toBe('utf-8');
        });
        it('should create section and save a fact if file is empty', async () => {
            mockFsAdapter.readFile.mockResolvedValue(''); // Simulate empty file
            const fact = 'The sky is blue';
            await MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter);
            const writeFileCall = mockFsAdapter.writeFile.mock.calls[0];
            const expectedContent = `${MEMORY_SECTION_HEADER}\n- ${fact}\n`;
            expect(writeFileCall[1]).toBe(expectedContent);
        });
        it('should add a fact to an existing section', async () => {
            const initialContent = `Some preamble.\n\n${MEMORY_SECTION_HEADER}\n- Existing fact 1\n`;
            mockFsAdapter.readFile.mockResolvedValue(initialContent);
            const fact = 'New fact 2';
            await MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter);
            expect(mockFsAdapter.writeFile).toHaveBeenCalledOnce();
            const writeFileCall = mockFsAdapter.writeFile.mock.calls[0];
            const expectedContent = `Some preamble.\n\n${MEMORY_SECTION_HEADER}\n- Existing fact 1\n- ${fact}\n`;
            expect(writeFileCall[1]).toBe(expectedContent);
        });
        it('should add a fact to an existing empty section', async () => {
            const initialContent = `Some preamble.\n\n${MEMORY_SECTION_HEADER}\n`; // Empty section
            mockFsAdapter.readFile.mockResolvedValue(initialContent);
            const fact = 'First fact in section';
            await MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter);
            expect(mockFsAdapter.writeFile).toHaveBeenCalledOnce();
            const writeFileCall = mockFsAdapter.writeFile.mock.calls[0];
            const expectedContent = `Some preamble.\n\n${MEMORY_SECTION_HEADER}\n- ${fact}\n`;
            expect(writeFileCall[1]).toBe(expectedContent);
        });
        it('should add a fact when other ## sections exist and preserve spacing', async () => {
            const initialContent = `${MEMORY_SECTION_HEADER}\n- Fact 1\n\n## Another Section\nSome other text.`;
            mockFsAdapter.readFile.mockResolvedValue(initialContent);
            const fact = 'Fact 2';
            await MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter);
            expect(mockFsAdapter.writeFile).toHaveBeenCalledOnce();
            const writeFileCall = mockFsAdapter.writeFile.mock.calls[0];
            // Note: The implementation ensures a single newline at the end if content exists.
            const expectedContent = `${MEMORY_SECTION_HEADER}\n- Fact 1\n- ${fact}\n\n## Another Section\nSome other text.\n`;
            expect(writeFileCall[1]).toBe(expectedContent);
        });
        it('should correctly trim and add a fact that starts with a dash', async () => {
            mockFsAdapter.readFile.mockResolvedValue(`${MEMORY_SECTION_HEADER}\n`);
            const fact = '- - My fact with dashes';
            await MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter);
            const writeFileCall = mockFsAdapter.writeFile.mock.calls[0];
            const expectedContent = `${MEMORY_SECTION_HEADER}\n- My fact with dashes\n`;
            expect(writeFileCall[1]).toBe(expectedContent);
        });
        it('should handle error from fsAdapter.writeFile', async () => {
            mockFsAdapter.readFile.mockResolvedValue('');
            mockFsAdapter.writeFile.mockRejectedValue(new Error('Disk full'));
            const fact = 'This will fail';
            await expect(MemoryTool.performAddMemoryEntry(fact, testFilePath, mockFsAdapter)).rejects.toThrow('[MemoryTool] Failed to add memory entry: Disk full');
        });
    });
    describe('execute (instance method)', () => {
        let memoryTool;
        let performAddMemoryEntrySpy;
        beforeEach(() => {
            memoryTool = new MemoryTool();
            // Spy on the static method for these tests
            performAddMemoryEntrySpy = vi
                .spyOn(MemoryTool, 'performAddMemoryEntry')
                .mockResolvedValue(undefined);
            // Cast needed as spyOn returns MockInstance
        });
        it('should have correct name, displayName, description, and schema', () => {
            expect(memoryTool.name).toBe('save_memory');
            expect(memoryTool.displayName).toBe('SaveMemory');
            expect(memoryTool.description).toContain('Saves a specific piece of information');
            expect(memoryTool.schema).toBeDefined();
            expect(memoryTool.schema.name).toBe('save_memory');
            expect(memoryTool.schema.parametersJsonSchema).toBeDefined();
        });
        it('should call performAddMemoryEntry with correct parameters and return success for global scope', async () => {
            const params = { fact: 'The sky is blue', scope: 'global' };
            const invocation = memoryTool.build(params);
            const result = await invocation.execute(mockAbortSignal);
            // Use getCurrentGeminiMdFilename for the default expectation before any setGeminiMdFilename calls in a test
            const expectedFilePath = path.join(os.homedir(), '.qwen', getCurrentGeminiMdFilename());
            // For this test, we expect the actual fs methods to be passed
            const expectedFsArgument = {
                readFile: fs.readFile,
                writeFile: fs.writeFile,
                mkdir: fs.mkdir,
            };
            expect(performAddMemoryEntrySpy).toHaveBeenCalledWith(params.fact, expectedFilePath, expectedFsArgument);
            const successMessage = `Okay, I've remembered that in global memory: "${params.fact}"`;
            expect(result.llmContent).toBe(successMessage);
            expect(result.returnDisplay).toBe(successMessage);
        });
        it('should call performAddMemoryEntry with correct parameters and return success for project scope', async () => {
            const params = { fact: 'The sky is blue', scope: 'project' };
            const invocation = memoryTool.build(params);
            const result = await invocation.execute(mockAbortSignal);
            // For project scope, expect the file to be in current working directory
            const expectedFilePath = path.join(process.cwd(), getCurrentGeminiMdFilename());
            // For this test, we expect the actual fs methods to be passed
            const expectedFsArgument = {
                readFile: fs.readFile,
                writeFile: fs.writeFile,
                mkdir: fs.mkdir,
            };
            expect(performAddMemoryEntrySpy).toHaveBeenCalledWith(params.fact, expectedFilePath, expectedFsArgument);
            const successMessage = `Okay, I've remembered that in project memory: "${params.fact}"`;
            expect(result.llmContent).toBe(successMessage);
            expect(result.returnDisplay).toBe(successMessage);
        });
        it('should return an error if fact is empty', async () => {
            const params = { fact: ' ' }; // Empty fact
            expect(memoryTool.validateToolParams(params)).toBe('Parameter "fact" must be a non-empty string.');
            expect(() => memoryTool.build(params)).toThrow('Parameter "fact" must be a non-empty string.');
        });
        it('should handle errors from performAddMemoryEntry', async () => {
            const params = { fact: 'This will fail', scope: 'global' };
            const underlyingError = new Error('[MemoryTool] Failed to add memory entry: Disk full');
            performAddMemoryEntrySpy.mockRejectedValue(underlyingError);
            const invocation = memoryTool.build(params);
            const result = await invocation.execute(mockAbortSignal);
            expect(result.llmContent).toBe(`Error saving memory: ${underlyingError.message}`);
            expect(result.returnDisplay).toBe(`Error saving memory: ${underlyingError.message}`);
            expect(result.error?.type).toBe(ToolErrorType.MEMORY_TOOL_EXECUTION_ERROR);
        });
        it('should return error when executing without scope parameter', async () => {
            const params = { fact: 'Test fact' };
            const invocation = memoryTool.build(params);
            const result = await invocation.execute(mockAbortSignal);
            expect(result.llmContent).toContain('Please specify where to save this memory');
            expect(result.llmContent).toContain('Global:');
            expect(result.llmContent).toContain('Project:');
            expect(result.returnDisplay).toContain('Global:');
            expect(result.returnDisplay).toContain('Project:');
        });
    });
    describe('shouldConfirmExecute', () => {
        let memoryTool;
        beforeEach(() => {
            memoryTool = new MemoryTool();
            // Mock fs.readFile to return empty string (file doesn't exist)
            vi.mocked(fs.readFile).mockResolvedValue('');
            // Clear allowlist before each test to ensure clean state
            const invocation = memoryTool.build({ fact: 'test', scope: 'global' });
             
            invocation.constructor.allowlist.clear();
        });
        it('should return confirmation details when memory file is not allowlisted for global scope', async () => {
            const params = { fact: 'Test fact', scope: 'global' };
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            // Extract properties for assertion outside conditional
            const isEditType = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit';
            const fileName = isEditType ? result.fileName : undefined;
            const fileDiff = isEditType ? result.fileDiff : undefined;
            const newContent = isEditType ? result.newContent : undefined;
            expect(isEditType).toBe(true);
            expect(fileName).toContain(path.join('mock', 'home', '.qwen'));
            expect(fileName).toContain('QWEN.md');
            expect(fileDiff).toContain('+## Qwen Added Memories');
            expect(fileDiff).toContain('+- Test fact');
            expect(newContent).toContain('- Test fact');
        });
        it('should return confirmation details when memory file is not allowlisted for project scope', async () => {
            const params = { fact: 'Test fact', scope: 'project' };
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            // Extract properties for assertion outside conditional
            const isEditType = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit';
            const fileName = isEditType ? result.fileName : undefined;
            const fileDiff = isEditType ? result.fileDiff : undefined;
            const newContent = isEditType ? result.newContent : undefined;
            expect(isEditType).toBe(true);
            expect(fileName).toBe(path.join(process.cwd(), 'QWEN.md'));
            expect(fileDiff).toContain('+## Qwen Added Memories');
            expect(fileDiff).toContain('+- Test fact');
            expect(newContent).toContain('- Test fact');
        });
        it('should return false when memory file is already allowlisted for global scope', async () => {
            const params = { fact: 'Test fact', scope: 'global' };
            const memoryFilePath = path.join(os.homedir(), '.qwen', getCurrentGeminiMdFilename());
            const invocation = memoryTool.build(params);
            // Add the memory file to the allowlist with the scope-specific key format
             
            invocation.constructor.allowlist.add(`${memoryFilePath}_global`);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBe(false);
        });
        it('should return false when memory file is already allowlisted for project scope', async () => {
            const params = { fact: 'Test fact', scope: 'project' };
            const memoryFilePath = path.join(process.cwd(), getCurrentGeminiMdFilename());
            const invocation = memoryTool.build(params);
            // Add the memory file to the allowlist with the scope-specific key format
             
            invocation.constructor.allowlist.add(`${memoryFilePath}_project`);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBe(false);
        });
        it('should add memory file to allowlist when ProceedAlways is confirmed for global scope', async () => {
            const params = { fact: 'Test fact', scope: 'global' };
            const memoryFilePath = path.join(os.homedir(), '.qwen', getCurrentGeminiMdFilename());
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            expect(result).toMatchObject({
                type: 'edit',
            });
            // Extract properties for assertion outside conditional
            const typedResult = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit'
                ? result
                : null;
            if (typedResult) {
                // Simulate the onConfirm callback
                await typedResult.onConfirm(ToolConfirmationOutcome.ProceedAlways);
            }
            // Check that the memory file was added to the allowlist with the scope-specific key format
            expect(
             
            invocation.constructor.allowlist.has(`${memoryFilePath}_global`)).toBe(true);
        });
        it('should add memory file to allowlist when ProceedAlways is confirmed for project scope', async () => {
            const params = { fact: 'Test fact', scope: 'project' };
            const memoryFilePath = path.join(process.cwd(), getCurrentGeminiMdFilename());
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            expect(result).toMatchObject({
                type: 'edit',
            });
            // Extract properties for assertion outside conditional
            const typedResult = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit'
                ? result
                : null;
            if (typedResult) {
                // Simulate the onConfirm callback
                await typedResult.onConfirm(ToolConfirmationOutcome.ProceedAlways);
            }
            // Check that the memory file was added to the allowlist with the scope-specific key format
            expect(
             
            invocation.constructor.allowlist.has(`${memoryFilePath}_project`)).toBe(true);
        });
        it('should not add memory file to allowlist when other outcomes are confirmed', async () => {
            const params = { fact: 'Test fact', scope: 'global' };
            const memoryFilePath = path.join(os.homedir(), '.qwen', getCurrentGeminiMdFilename());
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            // Extract properties for assertion outside conditional
            const isEditType = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit';
            const typedResult = isEditType ? result : null;
            expect(isEditType).toBe(true);
            if (typedResult) {
                // Simulate the onConfirm callback with different outcomes
                await typedResult.onConfirm(ToolConfirmationOutcome.ProceedOnce);
                await typedResult.onConfirm(ToolConfirmationOutcome.Cancel);
            }
            // Check that the memory file was NOT added to the allowlist for non-ProceedAlways outcomes
             
            const allowlist = invocation.constructor.allowlist;
            expect(allowlist.has(`${memoryFilePath}_global`)).toBe(false);
        });
        it('should handle existing memory file with content for global scope', async () => {
            const params = { fact: 'New fact', scope: 'global' };
            const existingContent = 'Some existing content.\n\n## Qwen Added Memories\n- Old fact\n';
            // Mock fs.readFile to return existing content
            vi.mocked(fs.readFile).mockResolvedValue(existingContent);
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            expect(result).toMatchObject({
                type: 'edit',
            });
            // Extract properties for assertion outside conditional
            const isEditType = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit';
            const title = isEditType ? result.title : undefined;
            const fileDiff = isEditType ? result.fileDiff : undefined;
            const originalContent = isEditType ? result.originalContent : undefined;
            const newContent = isEditType ? result.newContent : undefined;
            const expectedPath = path.join('~', '.qwen', 'QWEN.md');
            expect(isEditType).toBe(true);
            expect(title).toBe(`Confirm Memory Save: ${expectedPath} (global)`);
            expect(fileDiff).toContain('Index: QWEN.md');
            expect(fileDiff).toContain('+- New fact');
            expect(originalContent).toBe(existingContent);
            expect(newContent).toContain('- Old fact');
            expect(newContent).toContain('- New fact');
        });
        it('should prompt for scope selection when scope is not specified', async () => {
            const params = { fact: 'Test fact' };
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            // Extract properties for assertion outside conditional
            const isEditType = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit';
            const title = isEditType ? result.title : undefined;
            const fileName = isEditType ? result.fileName : undefined;
            const fileDiff = isEditType ? result.fileDiff : undefined;
            const originalContent = isEditType ? result.originalContent : undefined;
            expect(isEditType).toBe(true);
            expect(title).toContain('Choose Memory Location');
            expect(title).toContain('GLOBAL');
            expect(title).toContain('PROJECT');
            expect(fileName).toBe('QWEN.md');
            expect(fileDiff).toContain('Test fact');
            expect(fileDiff).toContain('--- QWEN.md');
            expect(fileDiff).toContain('+++ QWEN.md');
            expect(fileDiff).toContain('+- Test fact');
            expect(originalContent).toContain('scope: global');
            expect(originalContent).toContain('INSTRUCTIONS:');
        });
        it('should show correct file paths in scope selection prompt', async () => {
            const params = { fact: 'Test fact' };
            const invocation = memoryTool.build(params);
            const result = await invocation.shouldConfirmExecute(mockAbortSignal);
            expect(result).toBeDefined();
            expect(result).not.toBe(false);
            // Extract properties for assertion outside conditional
            const isEditType = result &&
                typeof result === 'object' &&
                'type' in result &&
                result.type === 'edit';
            const fileDiff = isEditType ? result.fileDiff : undefined;
            const globalPath = path.join('~', '.qwen', 'QWEN.md');
            const projectPath = path.join(process.cwd(), 'QWEN.md');
            expect(isEditType).toBe(true);
            expect(fileDiff).toContain(`Global: ${globalPath}`);
            expect(fileDiff).toContain(`Project: ${projectPath}`);
            expect(fileDiff).toContain('(shared across all projects)');
            expect(fileDiff).toContain('(current project only)');
        });
    });
    describe('getDescription', () => {
        let memoryTool;
        beforeEach(() => {
            memoryTool = new MemoryTool();
        });
        it('should return correct description for global scope', () => {
            const params = { fact: 'Test fact', scope: 'global' };
            const invocation = memoryTool.build(params);
            const description = invocation.getDescription();
            const expectedPath = path.join('~', '.qwen', 'QWEN.md');
            expect(description).toBe(`${expectedPath} (global)`);
        });
        it('should return correct description for project scope', () => {
            const params = { fact: 'Test fact', scope: 'project' };
            const invocation = memoryTool.build(params);
            const description = invocation.getDescription();
            const expectedPath = path.join(process.cwd(), 'QWEN.md');
            expect(description).toBe(`${expectedPath} (project)`);
        });
        it('should show choice prompt when scope is not specified', () => {
            const params = { fact: 'Test fact' };
            const invocation = memoryTool.build(params);
            const description = invocation.getDescription();
            const globalPath = path.join('~', '.qwen', 'QWEN.md');
            const projectPath = path.join(process.cwd(), 'QWEN.md');
            expect(description).toBe(`CHOOSE: ${globalPath} (global) OR ${projectPath} (project)`);
        });
    });
});
//# sourceMappingURL=memoryTool.test.js.map