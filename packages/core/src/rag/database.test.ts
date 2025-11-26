/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { MemoriDatabase } from './database.js';
import type { Config } from '../config/config.js';

// Mock config for testing
const createMockConfig = () => {
  return {
    storage: {
      getProjectTempDir: () => os.tmpdir(),
    },
  } as unknown as Config;
};

describe('MemoriDatabase', () => {
  let db: MemoriDatabase;
  let config: Config;

  beforeEach(() => {
    config = createMockConfig();
    db = new MemoriDatabase(config);
  });

  afterEach(() => {
    db.close();
  });

  it('should create tables on initialization', () => {
    const metadata = db.getAllFileMetadata();
    expect(metadata).toEqual([]);
  });

  it('should save and retrieve file metadata', () => {
    const metadata = {
      path: '/test/file.txt',
      hash: 'abc123',
      size: 100,
      lastModified: Date.now(),
    };

    const id = db.saveFileMetadata(metadata);
    expect(id).toBeGreaterThan(0);

    const retrieved = db.getFileMetadata('/test/file.txt');
    expect(retrieved).toEqual({
      id,
      ...metadata,
    });
  });

  it('should update file metadata if path already exists', () => {
    const initialMetadata = {
      path: '/test/file.txt',
      hash: 'abc123',
      size: 100,
      lastModified: Date.now(),
    };

    const id1 = db.saveFileMetadata(initialMetadata);
    expect(id1).toBeGreaterThan(0);

    const updatedMetadata = {
      path: '/test/file.txt',
      hash: 'def456', // Changed hash
      size: 200,      // Changed size
      lastModified: Date.now() + 1000,
    };

    const id2 = db.saveFileMetadata(updatedMetadata);
    expect(id2).toBe(id1); // Same ID

    const retrieved = db.getFileMetadata('/test/file.txt');
    expect(retrieved).toEqual({
      id: id1,
      ...updatedMetadata,
    });
  });

  it('should save and retrieve embedding chunks', () => {
    // First save a file to get a file ID
    const fileId = db.saveFileMetadata({
      path: '/test/file.txt',
      hash: 'abc123',
      size: 100,
      lastModified: Date.now(),
    });

    const embeddingChunks = [
      {
        fileId,
        content: 'Test content 1',
        embedding: [0.1, 0.2, 0.3],
        chunkIndex: 0,
        tokenCount: 10,
      },
      {
        fileId,
        content: 'Test content 2',
        embedding: [0.4, 0.5, 0.6],
        chunkIndex: 1,
        tokenCount: 15,
      },
    ];

    db.saveEmbeddingChunks(fileId, embeddingChunks);

    const retrievedChunks = db.getEmbeddingChunks(fileId);
    expect(retrievedChunks).toHaveLength(2);
    expect(retrievedChunks[0].content).toBe('Test content 1');
    expect(retrievedChunks[0].embedding).toEqual([0.1, 0.2, 0.3]);
    expect(retrievedChunks[1].content).toBe('Test content 2');
    expect(retrievedChunks[1].embedding).toEqual([0.4, 0.5, 0.6]);
  });

  it('should create and update index jobs', () => {
    const jobId = db.createIndexJob(10);
    expect(jobId).toBeGreaterThan(0);

    const initialJob = db.getIndexJob(jobId);
    expect(initialJob).toEqual({
      id: jobId,
      status: 'pending',
      totalFiles: 10,
      processedFiles: 0,
      createdAt: expect.any(Number),
      updatedAt: expect.any(Number),
    });

    const success = db.updateIndexJob(jobId, {
      status: 'running',
      processedFiles: 5,
    });
    expect(success).toBe(true);

    const updatedJob = db.getIndexJob(jobId);
    expect(updatedJob?.status).toBe('running');
    expect(updatedJob?.processedFiles).toBe(5);
  });

  it('should perform cosine similarity search', () => {
    // First save a file to get a file ID
    const fileId = db.saveFileMetadata({
      path: '/test/file.txt',
      hash: 'abc123',
      size: 100,
      lastModified: Date.now(),
    });

    // Save some embedding chunks
    const embeddingChunks = [
      {
        fileId,
        content: 'Similar content for testing',
        embedding: [0.8, 0.1, 0.9],
        chunkIndex: 0,
        tokenCount: 10,
      },
      {
        fileId,
        content: 'Different content',
        embedding: [0.2, 0.3, 0.1],
        chunkIndex: 1,
        tokenCount: 15,
      },
    ];

    db.saveEmbeddingChunks(fileId, embeddingChunks);

    // Search for similar content using a similar vector
    const targetEmbedding = [0.7, 0.2, 0.8]; // Similar to the first chunk
    const results = db.searchSimilarEmbeddings(targetEmbedding, 5);

    expect(results).toHaveLength(2);
    // The first result should be the most similar
    expect(results[0].content).toBe('Similar content for testing');
  });

  it('should handle cache operations', () => {
    // Test setting and getting from cache
    db.setCache('test-key', 'test-value');
    const value = db.getCache('test-key');
    expect(value).toBe('test-value');

    // Test setting with TTL
    db.setCache('test-key-ttl', 'test-value-ttl', 1); // 1 second TTL
    const valueWithTtl = db.getCache('test-key-ttl');
    expect(valueWithTtl).toBe('test-value-ttl');

    // Clear expired cache (none should be expired yet)
    const cleared = db.clearExpiredCache();
    expect(cleared).toBe(0);

    // Set a value with immediate expiration
    db.setCache('expired-key', 'expired-value', -1); // Expired immediately
    const expiredValue = db.getCache('expired-key');
    expect(expiredValue).toBeNull();

    // Now clear expired cache
    const clearedAfter = db.clearExpiredCache();
    expect(clearedAfter).toBe(1);
  });
});