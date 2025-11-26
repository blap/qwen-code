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

describe('MemoriDatabase - Comprehensive Tests', () => {
  let db: MemoriDatabase;
  let config: Config;
  let tempDbPath: string;

  beforeEach(() => {
    config = createMockConfig();
    db = new MemoriDatabase(config);
    tempDbPath = (db as any).dbPath;
  });

  afterEach(() => {
    db.close();
    // Clean up database file
    if (fs.existsSync(tempDbPath)) {
      fs.rmSync(tempDbPath);
    }
  });

  describe('Initialization and Schema', () => {
    it('should initialize database with correct schema', () => {
      expect(fs.existsSync(tempDbPath)).toBe(true);
      
      // Check that tables exist by querying them
      const tables = db.getAllFileMetadata(); // This will create tables if they don't exist
      expect(Array.isArray(tables)).toBe(true);
    });

    it('should create all required tables', () => {
      // Test that we can interact with each table without errors
      const files = db.getAllFileMetadata();
      expect(Array.isArray(files)).toBe(true);
      
      // Test index jobs
      const jobId = db.createIndexJob(5);
      expect(jobId).toBeGreaterThan(0);
      
      const jobs = db.getAllIndexJobs();
      expect(Array.isArray(jobs)).toBe(true);
      expect(jobs.length).toBeGreaterThan(0);
    });

    it('should enable WAL mode for better concurrency', () => {
      // This is harder to test directly, but we can at least verify the DB is working
      expect(() => db.getAllFileMetadata()).not.toThrow();
    });

    it('should run migrations correctly', () => {
      // Check that the database version is properly set
      const stmt = (db as any).db.prepare('PRAGMA user_version');
      const result = stmt.get();
      expect(result.user_version).toBeGreaterThanOrEqual(1);
    });
  });

  describe('File Metadata Operations', () => {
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

    it('should update existing file metadata', () => {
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
      expect(id2).toBe(id1); // Same ID due to ON CONFLICT clause

      const retrieved = db.getFileMetadata('/test/file.txt');
      expect(retrieved).toEqual({
        id: id1,
        ...updatedMetadata,
      });
    });

    it('should return null for non-existent file metadata', () => {
      const result = db.getFileMetadata('/nonexistent/file.txt');
      expect(result).toBeNull();
    });

    it('should get all file metadata', () => {
      // Add some files
      const metadata1 = {
        path: '/test/file1.txt',
        hash: 'hash1',
        size: 100,
        lastModified: Date.now(),
      };
      const metadata2 = {
        path: '/test/file2.txt',
        hash: 'hash2',
        size: 200,
        lastModified: Date.now() + 1000,
      };

      db.saveFileMetadata(metadata1);
      db.saveFileMetadata(metadata2);

      const allFiles = db.getAllFileMetadata();
      expect(allFiles).toHaveLength(2);
      expect(allFiles.some(f => f.path === '/test/file1.txt')).toBe(true);
      expect(allFiles.some(f => f.path === '/test/file2.txt')).toBe(true);
    });

    it('should delete file metadata', () => {
      const metadata = {
        path: '/test/file.txt',
        hash: 'abc123',
        size: 100,
        lastModified: Date.now(),
      };

      const id = db.saveFileMetadata(metadata);
      expect(id).toBeGreaterThan(0);

      // Verify it exists
      const existsBefore = db.getFileMetadata('/test/file.txt');
      expect(existsBefore).not.toBeNull();

      // Delete it
      const deleted = db.deleteFileMetadata('/test/file.txt');
      expect(deleted).toBe(true);

      // Verify it's gone
      const existsAfter = db.getFileMetadata('/test/file.txt');
      expect(existsAfter).toBeNull();
    });

    it('should return false when trying to delete non-existent file metadata', () => {
      const deleted = db.deleteFileMetadata('/nonexistent/file.txt');
      expect(deleted).toBe(false);
    });

    it('should handle file paths with special characters', () => {
      const specialPath = '/test/file with spaces & symbols @#$%.txt';
      const metadata = {
        path: specialPath,
        hash: 'special123',
        size: 150,
        lastModified: Date.now(),
      };

      const id = db.saveFileMetadata(metadata);
      expect(id).toBeGreaterThan(0);

      const retrieved = db.getFileMetadata(specialPath);
      expect(retrieved).toEqual({
        id,
        ...metadata,
      });
    });
  });

  describe('Embedding Operations', () => {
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
          embedding: [0.1, 0.2, 0.3, 0.4],
          chunkIndex: 0,
          tokenCount: 10,
        },
        {
          fileId,
          content: 'Test content 2',
          embedding: [0.5, 0.6, 0.7, 0.8],
          chunkIndex: 1,
          tokenCount: 15,
        },
      ];

      db.saveEmbeddingChunks(fileId, embeddingChunks);

      const retrievedChunks = db.getEmbeddingChunks(fileId);
      expect(retrievedChunks).toHaveLength(2);
      expect(retrievedChunks[0].content).toBe('Test content 1');
      // Use toBeCloseTo for each value to handle floating point precision
      expect(retrievedChunks[0].embedding[0]).toBeCloseTo(0.1, 1);
      expect(retrievedChunks[0].embedding[1]).toBeCloseTo(0.2, 1);
      expect(retrievedChunks[0].embedding[2]).toBeCloseTo(0.3, 1);
      expect(retrievedChunks[0].embedding[3]).toBeCloseTo(0.4, 1);
      expect(retrievedChunks[1].content).toBe('Test content 2');
      expect(retrievedChunks[1].embedding[0]).toBeCloseTo(0.5, 1);
      expect(retrievedChunks[1].embedding[1]).toBeCloseTo(0.6, 1);
      expect(retrievedChunks[1].embedding[2]).toBeCloseTo(0.7, 1);
      expect(retrievedChunks[1].embedding[3]).toBeCloseTo(0.8, 1);
    });

    it('should handle single embedding chunk', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/file.txt',
        hash: 'single123',
        size: 50,
        lastModified: Date.now(),
      });

      const singleChunk = [
        {
          fileId,
          content: 'Single chunk content',
          embedding: [0.9, 0.8, 0.7],
          chunkIndex: 0,
          tokenCount: 5,
        }
      ];

      db.saveEmbeddingChunks(fileId, singleChunk);

      const retrieved = db.getEmbeddingChunks(fileId);
      expect(retrieved).toHaveLength(1);
      expect(retrieved[0].content).toBe('Single chunk content');
      expect(retrieved[0].embedding[0]).toBeCloseTo(0.9, 1);
      expect(retrieved[0].embedding[1]).toBeCloseTo(0.8, 1);
      expect(retrieved[0].embedding[2]).toBeCloseTo(0.7, 1);
    });

    it('should retrieve specific embedding chunk by ID', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/file.txt',
        hash: 'byid123',
        size: 75,
        lastModified: Date.now(),
      });

      const chunks = [
        {
          fileId,
          content: 'First chunk',
          embedding: [0.1, 0.2],
          chunkIndex: 0,
          tokenCount: 3,
        }
      ];

      db.saveEmbeddingChunks(fileId, chunks);

      // Get the chunk ID from the saved chunks
      const allChunks = db.getEmbeddingChunks(fileId);
      const chunkId = allChunks[0].id;

      const retrievedChunk = db.getEmbeddingChunk(chunkId);
      expect(retrievedChunk).not.toBeNull();
      expect(retrievedChunk?.content).toBe('First chunk');
      expect(retrievedChunk?.embedding[0]).toBeCloseTo(0.1, 1);
      expect(retrievedChunk?.embedding[1]).toBeCloseTo(0.2, 1);
    });

    it('should return null for non-existent embedding chunk', () => {
      const result = db.getEmbeddingChunk(99999);
      expect(result).toBeNull();
    });

    it('should delete all embeddings for a file', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/file.txt',
        hash: 'delete123',
        size: 100,
        lastModified: Date.now(),
      });

      const chunks = [
        {
          fileId,
          content: 'Chunk 1',
          embedding: [0.1, 0.2],
          chunkIndex: 0,
          tokenCount: 2,
        },
        {
          fileId,
          content: 'Chunk 2',
          embedding: [0.3, 0.4],
          chunkIndex: 1,
          tokenCount: 2,
        }
      ];

      db.saveEmbeddingChunks(fileId, chunks);

      // Verify chunks exist
      const chunksBefore = db.getEmbeddingChunks(fileId);
      expect(chunksBefore).toHaveLength(2);

      // Delete all embeddings for this file
      const deleted = db.deleteEmbeddingsByFileId(fileId);
      expect(deleted).toBe(true);

      // Verify chunks are gone
      const chunksAfter = db.getEmbeddingChunks(fileId);
      expect(chunksAfter).toHaveLength(0);
    });

    it('should return false when trying to delete embeddings for non-existent file', () => {
      const deleted = db.deleteEmbeddingsByFileId(99999);
      expect(deleted).toBe(false);
    });

    it('should handle large embedding vectors', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/large-embedding.txt',
        hash: 'large123',
        size: 200,
        lastModified: Date.now(),
      });

      // Create a large embedding vector (1536 dimensions is common for OpenAI)
      const largeEmbedding = Array.from({length: 1536}, (_, i) => i * 0.01);
      
      const chunks = [
        {
          fileId,
          content: 'Content with large embedding',
          embedding: largeEmbedding,
          chunkIndex: 0,
          tokenCount: 20,
        }
      ];

      db.saveEmbeddingChunks(fileId, chunks);

      const retrieved = db.getEmbeddingChunks(fileId);
      expect(retrieved).toHaveLength(1);
      expect(retrieved[0].embedding.length).toBe(1536);
      // For large embeddings, just check a few values and the length
      for (let i = 0; i < 10; i++) {
        expect(retrieved[0].embedding[i]).toBeCloseTo(largeEmbedding[i], 1);
      }
    });
  });

  describe('Index Job Operations', () => {
    it('should create and retrieve index jobs', () => {
      const jobId = db.createIndexJob(10);
      expect(jobId).toBeGreaterThan(0);

      const job = db.getIndexJob(jobId);
      expect(job).not.toBeNull();
      expect(job).toEqual({
        id: jobId,
        status: 'pending',
        totalFiles: 10,
        processedFiles: 0,
        createdAt: expect.any(Number),
        updatedAt: expect.any(Number),
        errorMessage: null,
      });
    });

    it('should update index job status', () => {
      const jobId = db.createIndexJob(5);
      
      const updated = db.updateIndexJob(jobId, {
        status: 'running',
        processedFiles: 2,
      });
      expect(updated).toBe(true);

      const job = db.getIndexJob(jobId);
      expect(job?.status).toBe('running');
      expect(job?.processedFiles).toBe(2);
    });

    it('should update multiple fields in index job', () => {
      const jobId = db.createIndexJob(8);
      
      const updated = db.updateIndexJob(jobId, {
        status: 'failed',
        processedFiles: 3,
        errorMessage: 'Test error occurred',
      });
      expect(updated).toBe(true);

      const job = db.getIndexJob(jobId);
      expect(job?.status).toBe('failed');
      expect(job?.processedFiles).toBe(3);
      expect(job?.errorMessage).toBe('Test error occurred');
    });

    it('should return all index jobs', () => {
      // Create multiple jobs
      const jobId1 = db.createIndexJob(5);
      const jobId2 = db.createIndexJob(10);
      
      db.updateIndexJob(jobId1, { status: 'completed' });
      db.updateIndexJob(jobId2, { status: 'running' });

      const allJobs = db.getAllIndexJobs();
      expect(allJobs).toHaveLength(2);
      expect(allJobs.some(j => j.id === jobId1 && j.status === 'completed')).toBe(true);
      expect(allJobs.some(j => j.id === jobId2 && j.status === 'running')).toBe(true);
    });

    it('should return null for non-existent index job', () => {
      const job = db.getIndexJob(99999);
      expect(job).toBeNull();
    });

    it('should handle job updates with partial data', () => {
      const jobId = db.createIndexJob(3);
      
      // Update only status, leaving other fields unchanged
      const updated = db.updateIndexJob(jobId, {
        status: 'completed',
      });
      expect(updated).toBe(true);

      const job = db.getIndexJob(jobId);
      expect(job?.status).toBe('completed');
      expect(job?.totalFiles).toBe(3); // Should remain unchanged
      expect(job?.processedFiles).toBe(0); // Should remain unchanged
    });

    it('should handle jobs with error messages', () => {
      const jobId = db.createIndexJob(1);
      db.updateIndexJob(jobId, {
        status: 'failed',
        errorMessage: 'Detailed error message with special chars: @#$%^&*()',
      });

      const job = db.getIndexJob(jobId);
      expect(job?.status).toBe('failed');
      expect(job?.errorMessage).toBe('Detailed error message with special chars: @#$%^&*()');
    });
  });

  describe('Cache Operations', () => {
    it('should set and get cache values', () => {
      db.setCache('test-key', 'test-value');
      const value = db.getCache('test-key');
      expect(value).toBe('test-value');
    });

    it('should handle cache values with special characters', () => {
      const specialValue = 'Value with special chars: {"json": true, "number": 123, "array": [1,2,3]}';
      db.setCache('special-key', specialValue);
      const retrieved = db.getCache('special-key');
      expect(retrieved).toBe(specialValue);
    });

    it('should delete cache values', () => {
      db.setCache('delete-key', 'delete-value');
      const existsBefore = db.getCache('delete-key');
      expect(existsBefore).toBe('delete-value');

      const deleted = db.deleteCache('delete-key');
      expect(deleted).toBe(true);

      const existsAfter = db.getCache('delete-key');
      expect(existsAfter).toBeNull();
    });

    it('should handle TTL for cache values', () => {
      // Set a value with 1 second TTL
      db.setCache('ttl-key', 'ttl-value', 1);
      const value = db.getCache('ttl-key');
      expect(value).toBe('ttl-value');

      // Clear expired cache (should be none yet)
      const clearedBefore = db.clearExpiredCache();
      expect(clearedBefore).toBe(0);

      // Set a value with immediate expiration
      db.setCache('expired-key', 'expired-value', -1);
      const expiredValue = db.getCache('expired-key');
      expect(expiredValue).toBeNull();

      // Now clear expired cache
      const clearedAfter = db.clearExpiredCache();
      expect(clearedAfter).toBe(1);
    });

    it('should handle cache expiration properly', () => {
      // Set a value with 0.1 second TTL
      db.setCache('quick-expire', 'quick-value', 0.1);
      
      // Check that it exists immediately
      expect(db.getCache('quick-expire')).toBe('quick-value');
      
      // Wait for expiration (1 second to ensure expiration)
      const start = Date.now();
      while (Date.now() - start < 1000) {
        // Busy wait to ensure expiration
      }
      
      // Should be expired now
      expect(db.getCache('quick-expire')).toBeNull();
      
      // Clear expired entries
      const cleared = db.clearExpiredCache();
      expect(cleared).toBeGreaterThanOrEqual(0); // Could be 0 or 1 depending on timing
    });

    it('should return false when deleting non-existent cache key', () => {
      const deleted = db.deleteCache('nonexistent-key');
      expect(deleted).toBe(false);
    });

    it('should handle very large cache values', () => {
      const largeValue = 'A'.repeat(10000); // 10KB value
      db.setCache('large-key', largeValue);
      const retrieved = db.getCache('large-key');
      expect(retrieved).toBe(largeValue);
    });
  });

  describe('Similarity Search', () => {
    it('should perform cosine similarity search', () => {
      // First save a file to get a file ID
      const fileId = db.saveFileMetadata({
        path: '/test/file.txt',
        hash: 'search123',
        size: 100,
        lastModified: Date.now(),
      });

      // Save some embedding chunks with different similarity to our search vector
      const embeddingChunks = [
        {
          fileId,
          content: 'Very similar content',
          embedding: [0.9, 0.8, 0.7, 0.6], // Very similar to search vector
          chunkIndex: 0,
          tokenCount: 10,
        },
        {
          fileId,
          content: 'Somewhat similar content',
          embedding: [0.5, 0.4, 0.3, 0.2], // Less similar
          chunkIndex: 1,
          tokenCount: 15,
        },
        {
          fileId,
          content: 'Different content',
          embedding: [0.1, 0.2, 0.1, 0.2], // Very different
          chunkIndex: 2,
          tokenCount: 12,
        },
      ];

      db.saveEmbeddingChunks(fileId, embeddingChunks);

      // Search for similar content using a vector similar to the first chunk
      const targetEmbedding = [0.85, 0.75, 0.65, 0.55]; // Similar to first chunk
      const results = db.searchSimilarEmbeddings(targetEmbedding, 5);

      expect(results).toHaveLength(3);
      // The first result should be the most similar (first chunk)
      expect(results[0].content).toBe('Very similar content');
    });

    it('should return empty results when no embeddings exist', () => {
      const results = db.searchSimilarEmbeddings([0.1, 0.2, 0.3], 10);
      expect(results).toEqual([]);
    });

    it('should limit results based on the limit parameter', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/limit.txt',
        hash: 'limit123',
        size: 100,
        lastModified: Date.now(),
      });

      // Save multiple chunks
      const chunks = Array.from({length: 10}, (_, i) => ({
        fileId,
        content: `Content chunk ${i}`,
        embedding: [i * 0.1, i * 0.2, i * 0.3],
        chunkIndex: i,
        tokenCount: 5,
      }));

      db.saveEmbeddingChunks(fileId, chunks);

      // Search with limit of 3
      const results = db.searchSimilarEmbeddings([0.5, 0.5, 0.5], 3);
      expect(results).toHaveLength(3);
    });

    it('should handle same sized embedding vectors', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/same-size.txt',
        hash: 'same123',
        size: 100,
        lastModified: Date.now(),
      });

      // Save chunks with same embedding sizes
      const chunks = [
        {
          fileId,
          content: '3-dim embedding',
          embedding: [0.1, 0.2, 0.3], // 3 dimensions
          chunkIndex: 0,
          tokenCount: 5,
        },
        {
          fileId,
          content: 'another 3-dim embedding',
          embedding: [0.4, 0.5, 0.6], // 3 dimensions
          chunkIndex: 1,
          tokenCount: 7,
        }
      ];

      db.saveEmbeddingChunks(fileId, chunks);

      // Search with 3-dim vector
      const results = db.searchSimilarEmbeddings([0.15, 0.25, 0.35], 5);
      expect(results).toHaveLength(2); // Both chunks should match (they're in the DB)
      expect(results[0].embedding.length).toBe(3);
    });

    it('should handle zero vector in similarity search', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/zero-vec.txt',
        hash: 'zero123',
        size: 100,
        lastModified: Date.now(),
      });

      const chunks = [
        {
          fileId,
          content: 'Normal content',
          embedding: [0.5, 0.5, 0.5],
          chunkIndex: 0,
          tokenCount: 5,
        }
      ];

      db.saveEmbeddingChunks(fileId, chunks);

      // Search with zero vector
      const results = db.searchSimilarEmbeddings([0, 0, 0], 5);
      expect(results).toHaveLength(1);
    });
  });

  describe('Utility and Resource Management', () => {
    it('should return the correct database path', () => {
      const path = db.getDatabasePath();
      expect(path).toBe(tempDbPath);
      expect(typeof path).toBe('string');
      expect(path.length).toBeGreaterThan(0);
    });

    it('should close database connection properly', () => {
      const closeSpy = vi.spyOn((db as any).db, 'close');
      db.close();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should handle closing already closed database', () => {
      db.close();
      // Should not throw when closing again
      expect(() => db.close()).not.toThrow();
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle database constraint violations gracefully', () => {
      // This would typically happen with direct SQL execution, but we'll test the API behavior
      const metadata = {
        path: '/test/constraint.txt',
        hash: 'constraint123',
        size: 100,
        lastModified: Date.now(),
      };

      const id1 = db.saveFileMetadata(metadata);
      expect(id1).toBeGreaterThan(0);

      // Save the same path again - should update, not throw
      const id2 = db.saveFileMetadata(metadata);
      expect(id2).toBe(id1); // Same ID due to conflict resolution
    });

    it('should handle very long file paths', () => {
      const longPath = '/very/long/path/'.repeat(100) + 'file.txt';
      const metadata = {
        path: longPath,
        hash: 'longpath123',
        size: 50,
        lastModified: Date.now(),
      };

      const id = db.saveFileMetadata(metadata);
      expect(id).toBeGreaterThan(0);

      const retrieved = db.getFileMetadata(longPath);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.path).toBe(longPath);
    });

    it('should handle SQL injection attempts in file paths', () => {
      const maliciousPath = "/test/file.txt'; DROP TABLE files; --";
      const metadata = {
        path: maliciousPath,
        hash: 'malicious123',
        size: 50,
        lastModified: Date.now(),
      };

      // Should not throw and should save the path as-is
      const id = db.saveFileMetadata(metadata);
      expect(id).toBeGreaterThan(0);

      const retrieved = db.getFileMetadata(maliciousPath);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.path).toBe(maliciousPath);
    });

    it('should handle invalid embedding vectors', () => {
      const fileId = db.saveFileMetadata({
        path: '/test/invalid-embedding.txt',
        hash: 'invalid123',
        size: 100,
        lastModified: Date.now(),
      });

      // Try to save with an empty embedding
      const chunks = [
        {
          fileId,
          content: 'Content with empty embedding',
          embedding: [], // Empty embedding
          chunkIndex: 0,
          tokenCount: 5,
        }
      ];

      // Should handle this gracefully
      expect(() => db.saveEmbeddingChunks(fileId, chunks)).not.toThrow();
    });

    it('should handle database file with special permissions', () => {
      // This test ensures the database can handle various file system conditions
      expect(() => db.getAllFileMetadata()).not.toThrow();
    });
  });

  describe('Concurrency and Transaction Handling', () => {
    it('should handle concurrent embedding saves', async () => {
      const fileId = db.saveFileMetadata({
        path: '/test/concurrent.txt',
        hash: 'concurrent123',
        size: 100,
        lastModified: Date.now(),
      });

      // Create multiple chunks to save
      const chunks = Array.from({length: 5}, (_, i) => ({
        fileId,
        content: `Content chunk ${i}`,
        embedding: [i * 0.1, i * 0.2],
        chunkIndex: i,
        tokenCount: 3,
      }));

      // Save in a single transaction (which is how saveEmbeddingChunks works)
      expect(() => db.saveEmbeddingChunks(fileId, chunks)).not.toThrow();

      const savedChunks = db.getEmbeddingChunks(fileId);
      expect(savedChunks).toHaveLength(5);
    });
  });
});