/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoriQueryTool, MemoriIndexTool } from './tools.js';
import type { MemoriService } from './memoriService.js';
import type { EmbeddingChunk } from './database.js';

describe('MemoriQueryTool', () => {
  let memoriService: MemoriService;
  let queryTool: MemoriQueryTool;

  beforeEach(() => {
    memoriService = {
      query: vi.fn(),
    } as unknown as MemoriService;

    queryTool = new MemoriQueryTool(memoriService);
  });

  it('should have correct name and schema', () => {
    expect(MemoriQueryTool.Name).toBe('memori_query');
    expect(queryTool.schema).toBeDefined();
    expect(queryTool.schema.parametersJsonSchema).toBeDefined();
  });

  it('should execute query with default limit', async () => {
    const mockResults: EmbeddingChunk[] = [
      {
        id: 1,
        fileId: 1,
        content: 'Test content',
        embedding: [0.1, 0.2, 0.3],
        chunkIndex: 0,
        tokenCount: 10,
      }
    ];
    
    vi.mocked(memoriService.query).mockResolvedValue(mockResults);

    const invocation = queryTool.build({ query: 'test query' });
    const result = await invocation.execute(new AbortController().signal);

    expect(memoriService.query).toHaveBeenCalledWith('test query', 10);
    expect(result.llmContent).toContain('Test content');
  });

  it('should execute query with custom limit', async () => {
    const mockResults: EmbeddingChunk[] = [];
    vi.mocked(memoriService.query).mockResolvedValue(mockResults);

    const invocation = queryTool.build({ query: 'test query', limit: 5 });
    await invocation.execute(new AbortController().signal);

    expect(memoriService.query).toHaveBeenCalledWith('test query', 5);
  });

  it('should handle query errors', async () => {
    vi.mocked(memoriService.query).mockRejectedValue(new Error('Query failed'));

    const invocation = queryTool.build({ query: 'test query' });
    const result = await invocation.execute(new AbortController().signal);

    expect(result.error).toBeDefined();
    expect(result.error?.message).toContain('Query failed');
  });
});

describe('MemoriIndexTool', () => {
  let memoriService: MemoriService;
  let indexTool: MemoriIndexTool;

  beforeEach(() => {
    memoriService = {
      indexDirectory: vi.fn(),
      getIndexJobStatus: vi.fn(),
    } as unknown as MemoriService;

    indexTool = new MemoriIndexTool(memoriService);
  });

  it('should have correct name and schema', () => {
    expect(MemoriIndexTool.Name).toBe('memori_index');
    expect(indexTool.schema).toBeDefined();
    expect(indexTool.schema.parametersJsonSchema).toBeDefined();
  });

  it('should execute indexing with default options', async () => {
    vi.mocked(memoriService.indexDirectory).mockResolvedValue(1);
    vi.mocked(memoriService.getIndexJobStatus).mockReturnValue({
      status: 'completed',
      totalFiles: 5,
      processedFiles: 5,
      errorMessage: undefined,
    });

    const invocation = indexTool.build({ path: '/test/path' });
    const result = await invocation.execute(new AbortController().signal);

    expect(memoriService.indexDirectory).toHaveBeenCalledWith('/test/path', {
      include: undefined,
      exclude: undefined,
      recursive: true,
    });
    expect(result.llmContent).toContain('Indexing completed');
  });

  it('should execute indexing with custom options', async () => {
    vi.mocked(memoriService.indexDirectory).mockResolvedValue(1);
    vi.mocked(memoriService.getIndexJobStatus).mockReturnValue({
      status: 'completed',
      totalFiles: 3,
      processedFiles: 3,
      errorMessage: undefined,
    });

    const invocation = indexTool.build({
      path: '/test/path',
      include: ['**/*.ts'],
      exclude: ['**/node_modules/**'],
      recursive: false,
    });
    await invocation.execute(new AbortController().signal);

    expect(memoriService.indexDirectory).toHaveBeenCalledWith('/test/path', {
      include: ['**/*.ts'],
      exclude: ['**/node_modules/**'],
      recursive: false,
    });
  });

  it('should handle indexing errors', async () => {
    vi.mocked(memoriService.indexDirectory).mockRejectedValue(new Error('Indexing failed'));

    const invocation = indexTool.build({ path: '/test/path' });
    const result = await invocation.execute(new AbortController().signal);

    expect(result.error).toBeDefined();
    expect(result.error?.message).toContain('Indexing failed');
  });
});