/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { createMemoriCommand } from './cli.js';
import type { Config } from '../config/config.js';
import type { MemoriService } from './memoriService.js';
import type { FileDiscoveryService } from '../services/fileDiscoveryService.js';
import type { BaseLlmClient } from '../core/baseLlmClient.js';

// Mock config for testing
const createMockConfig = () => {
  const mockBaseLlmClient = {
    generateEmbedding: vi.fn().mockResolvedValue([[0.1, 0.2, 0.3]]),
  } as unknown as BaseLlmClient;

  return {
    storage: {
      getProjectTempDir: vi.fn().mockReturnValue('/tmp'),
    },
    getBaseLlmClient: vi.fn().mockReturnValue(mockBaseLlmClient),
    getProjectRoot: vi.fn().mockReturnValue('/project'),
    getFileService: vi.fn().mockReturnValue({
      findFiles: vi.fn().mockResolvedValue([]),
    }),
  } as unknown as Config;
};

// Mock console.log to prevent test output pollution
const mockConsoleLog = vi.fn();
const originalConsoleLog = console.log;

beforeEach(() => {
  console.log = mockConsoleLog;
});

afterEach(() => {
  console.log = originalConsoleLog;
  mockConsoleLog.mockClear();
});

describe('createMemoriCommand', () => {
  let config: Config;

  beforeEach(() => {
    config = createMockConfig();
  });

  it('should create memori command with subcommands', () => {
    const cmd = createMemoriCommand(config);
    
    expect(cmd.name()).toBe('memori');
    expect(cmd.commands).toHaveLength(4); // index, query, status, list
    
    const subcommandNames = cmd.commands.map(c => c.name());
    expect(subcommandNames).toContain('index');
    expect(subcommandNames).toContain('query');
    expect(subcommandNames).toContain('status');
    expect(subcommandNames).toContain('list');
  });

  it('should create index command with correct options', () => {
    const cmd = createMemoriCommand(config);
    const indexCmd = cmd.commands.find(c => c.name() === 'index');
    
    expect(indexCmd).toBeDefined();
    
    const options = indexCmd?.options || [];
    const optionFlags = options.map(o => o.flags);
    
    expect(optionFlags).toContain('-i, --include <patterns...>');
    expect(optionFlags).toContain('-e, --exclude <patterns...>');
    expect(optionFlags).toContain('-r, --recursive');
    expect(optionFlags).toContain('--no-recursive');
    expect(optionFlags).toContain('-c, --chunk-size <size>');
    expect(optionFlags).toContain('-o, --overlap-size <size>');
    expect(optionFlags).toContain('--max-file-size <size>');
  });

  it('should create query command with correct options', () => {
    const cmd = createMemoriCommand(config);
    const queryCmd = cmd.commands.find(c => c.name() === 'query');
    
    expect(queryCmd).toBeDefined();
    
    const options = queryCmd?.options || [];
    const optionFlags = options.map(o => o.flags);
    
    expect(optionFlags).toContain('-l, --limit <number>');
  });

  it('should create status command without options', () => {
    const cmd = createMemoriCommand(config);
    const statusCmd = cmd.commands.find(c => c.name() === 'status');
    
    expect(statusCmd).toBeDefined();
    expect(statusCmd?.options).toHaveLength(0);
  });

  it('should create list command without options', () => {
    const cmd = createMemoriCommand(config);
    const listCmd = cmd.commands.find(c => c.name() === 'list');
    
    expect(listCmd).toBeDefined();
    expect(listCmd?.options).toHaveLength(0);
  });
});