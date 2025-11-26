/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { MemoriService } from './memoriService.js';
import type { Config } from '../config/config.js';
import type { FileDiscoveryService } from '../services/fileDiscoveryService.js';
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

describe('MemoriService', () => {
  let service: MemoriService;
  let config: Config;
  let fileDiscoveryService: FileDiscoveryService;

  beforeEach(() => {
    config = createMockConfig();
    fileDiscoveryService = createMockFileDiscoveryService();
    service = new MemoriService(config, fileDiscoveryService);
  });

  afterEach(() => {
    service.close();
  });

  it('should initialize properly', () => {
    expect(service).toBeInstanceOf(MemoriService);
  });

  it('should create an index job when indexing a directory', async () => {
    const jobId = await service.indexDirectory('/test/dir');
    expect(jobId).toBeGreaterThan(0);

    const status = service.getIndexJobStatus(jobId);
    expect(status).not.toBeNull();
    expect(status?.status).toBe('completed'); // Since there are no files to process
  });

  it('should return empty results for query when no embeddings exist', async () => {
    const results = await service.query('test query');
    expect(results).toEqual([]);
  });

  it('should return all indexed files', () => {
    const files = service.getAllIndexedFiles();
    expect(Array.isArray(files)).toBe(true);
  });

  it('should return null for non-existent job status', () => {
    const status = service.getIndexJobStatus(99999);
    expect(status).toBeNull();
  });

  it('should handle file indexing properly', async () => {
    // Mock the base LLM client to return embeddings
    const mockEmbedding = [0.5, 0.6, 0.7];
    const mockBaseLlmClient = {
      generateEmbedding: vi.fn().mockResolvedValue([mockEmbedding]),
    } as unknown as BaseLlmClient;

    config.getBaseLlmClient = () => mockBaseLlmClient;

    // Create a new service instance with the updated config
    service = new MemoriService(config, fileDiscoveryService);

    // Create a temporary file for testing
    const tempFile = path.join(os.tmpdir(), 'test_file.txt');
    fs.writeFileSync(tempFile, 'This is a test file content for indexing.');

    try {
      // Index the file directory (containing our test file)
      const jobId = await service.indexDirectory(os.tmpdir(), {
        include: ['test_file.txt'],
        exclude: [],
        recursive: false,
      });

      // Check that the job completed
      const status = service.getIndexJobStatus(jobId);
      expect(status).not.toBeNull();
      expect(status?.status).toBe('completed');
    } finally {
      // Clean up
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    }
  });
});