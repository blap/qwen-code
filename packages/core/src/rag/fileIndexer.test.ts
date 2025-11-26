/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { FileIndexer } from './fileIndexer.js';
import type { Config } from '../config/config.js';
import type { FileDiscoveryService } from '../services/fileDiscoveryService.js';
import type { MemoriDatabase } from './database.js';
import type { BaseLlmClient } from '../core/baseLlmClient.js';

// Mock config for testing
const createMockConfig = () => {
  const mockBaseLlmClient = {
    generateEmbedding: vi.fn().mockResolvedValue([[0.1, 0.2, 0.3]]),
  } as unknown as BaseLlmClient;

  return {
    storage: {
      getProjectTempDir: () => os.tmpdir(),
    },
    getBaseLlmClient: () => mockBaseLlmClient,
    getFileService: () => ({
      findFiles: vi.fn().mockResolvedValue([]),
    }),
  } as unknown as Config;
};

// Mock FileDiscoveryService
const createMockFileDiscoveryService = () => {
  return {
    filterFiles: vi.fn().mockReturnValue([]),
  } as unknown as FileDiscoveryService;
};

// Mock Database
const createMockDatabase = () => {
  return {
    saveFileMetadata: vi.fn().mockReturnValue(1),
    getFileMetadata: vi.fn().mockReturnValue(null),
    getAllFileMetadata: vi.fn().mockReturnValue([]),
    deleteFileMetadata: vi.fn().mockReturnValue(true),
    saveEmbeddingChunks: vi.fn(),
    getEmbeddingChunks: vi.fn().mockReturnValue([]),
    getEmbeddingChunk: vi.fn().mockReturnValue(null),
    deleteEmbeddingsByFileId: vi.fn().mockReturnValue(true),
    createIndexJob: vi.fn().mockReturnValue(1),
    updateIndexJob: vi.fn().mockReturnValue(true),
    getIndexJob: vi.fn().mockReturnValue(null),
    getAllIndexJobs: vi.fn().mockReturnValue([]),
    setCache: vi.fn(),
    getCache: vi.fn().mockReturnValue(null),
    deleteCache: vi.fn().mockReturnValue(true),
    clearExpiredCache: vi.fn().mockReturnValue(0),
    searchSimilarEmbeddings: vi.fn().mockReturnValue([]),
    close: vi.fn(),
    getDatabasePath: vi.fn().mockReturnValue('/tmp/test.db'),
  } as unknown as MemoriDatabase;
};

describe('FileIndexer', () => {
  let indexer: FileIndexer;
  let config: Config;
  let database: MemoriDatabase;
  let fileDiscoveryService: FileDiscoveryService;

  beforeEach(() => {
    config = createMockConfig();
    database = createMockDatabase();
    fileDiscoveryService = createMockFileDiscoveryService();
    indexer = new FileIndexer(
      config,
      database,
      fileDiscoveryService,
      {
        chunkSize: 512,
        overlapSize: 50,
        maxFileSize: 1024 * 100, // 100KB
        enableChangeDetection: true,
      }
    );
  });

  it('should initialize properly', () => {
    expect(indexer).toBeInstanceOf(FileIndexer);
  });

  it('should discover files based on criteria', async () => {
    const files = await (indexer as any).discoverFiles('/test/dir', {
      include: ['**/*.ts'],
      exclude: ['**/node_modules/**'],
      recursive: true,
    });
    
    expect(Array.isArray(files)).toBe(true);
  });

  it('should chunk markdown content', () => {
    const content = '# Header\n\nThis is content under the header.\n\n## Subheader\n\nMore content.';
    const chunks = (indexer as any).chunkMarkdown(content, 50, 10);
    
    expect(Array.isArray(chunks)).toBe(true);
    expect(chunks.length).toBeGreaterThan(0);
  });

  it('should chunk text content', () => {
    const content = 'This is a long text that should be split into chunks. '.repeat(20);
    const chunks = (indexer as any).chunkText(content, 50, 10);
    
    expect(Array.isArray(chunks)).toBe(true);
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('should identify sensitive files', () => {
    const sensitiveFileChecks = [
      { path: 'config.json', content: '{"apiKey": "secret123"}', expected: true },
      { path: 'normal.txt', content: 'normal content', expected: false },
      { path: 'password.txt', content: 'password file', expected: true },
      { path: 'aws-keys.pem', content: '-----BEGIN RSA PRIVATE KEY-----', expected: true },
      { path: 'safe.md', content: 'documentation', expected: false },
    ];

    for (const testCase of sensitiveFileChecks) {
      const result = (indexer as any).isSensitiveFile(testCase.path, testCase.content);
      expect(result).toBe(testCase.expected);
    }
  });

  it('should estimate token count', () => {
    const text = 'This is a test sentence.';
    const count = (indexer as any).estimateTokenCount(text);
    
    // Rough estimation: ~6 tokens for 5 words
    expect(count).toBeGreaterThan(0);
  });

  it('should calculate file hash', () => {
    const content = 'test content for hashing';
    const hash = (indexer as any).calculateFileHash(content);
    
    expect(typeof hash).toBe('string');
    expect(hash.length).toBeGreaterThan(0);
  });
});