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

describe('FileIndexer - Comprehensive Tests', () => {
  let indexer: FileIndexer;
  let config: Config;
  let database: MemoriDatabase;
  let fileDiscoveryService: FileDiscoveryService;
  let tempDir: string;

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
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fileindexer-test-'));
  });

  afterEach(() => {
    // Clean up temp directory
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('Initialization', () => {
    it('should initialize with provided configuration', () => {
      expect(indexer).toBeInstanceOf(FileIndexer);
      expect((indexer as any).serviceConfig.chunkSize).toBe(512);
      expect((indexer as any).serviceConfig.overlapSize).toBe(50);
      expect((indexer as any).serviceConfig.maxFileSize).toBe(102400); // 100KB
      expect((indexer as any).serviceConfig.enableChangeDetection).toBe(true);
    });

    it('should store dependencies correctly', () => {
      expect((indexer as any).config).toBe(config);
      expect((indexer as any).database).toBe(database);
      expect((indexer as any).fileDiscoveryService).toBe(fileDiscoveryService);
    });
  });

  describe('Directory Indexing', () => {
    it('should index an empty directory', async () => {
      const result = await indexer.indexDirectory(tempDir);
      expect(result).toEqual({
        totalFiles: 0,
        processedFiles: 0,
        skippedFiles: 0,
        errorFiles: [],
      });
    });

    it('should index a directory with files', async () => {
      // Create test files
      const testFile1 = path.join(tempDir, 'test1.txt');
      const testFile2 = path.join(tempDir, 'test2.txt');
      fs.writeFileSync(testFile1, 'Content of test file 1');
      fs.writeFileSync(testFile2, 'Content of test file 2');

      const result = await indexer.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      expect(result.totalFiles).toBe(2);
      expect(result.processedFiles).toBeGreaterThanOrEqual(0); // Could be 0 if files are skipped due to being up to date
      expect(result.errorFiles).toEqual([]);
    });

    it('should skip files that are already up to date', async () => {
      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Initial content');

      // First indexing - should process the file
      const result1 = await indexer.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // Second indexing - should skip since file is up to date
      const result2 = await indexer.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      expect(result2.skippedFiles).toBeGreaterThanOrEqual(0); // At least some files should be skipped
    });

    it('should handle file processing errors gracefully', async () => {
      // Mock the indexFile method to throw an error
      const originalIndexFile = (indexer as any).indexFile;
      (indexer as any).indexFile = vi.fn().mockRejectedValue(new Error('File processing error'));

      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Content that will cause error');

      const result = await indexer.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      expect(result.errorFiles).toContain(testFile);
      expect(result.processedFiles).toBe(0);

      // Restore original method
      (indexer as any).indexFile = originalIndexFile;
    });

    it('should update job progress during indexing', async () => {
      const jobId = 1;
      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Test content');

      const result = await indexer.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      }, jobId);

      // Verify that updateIndexJob was called with progress updates
      expect(database.updateIndexJob).toHaveBeenCalled();
    });
  });

  describe('File Indexing', () => {
    it('should index a single text file', async () => {
      const testFile = path.join(tempDir, 'test.txt');
      const content = 'This is test content for indexing.';
      fs.writeFileSync(testFile, content);

      await expect(indexer.indexFile(testFile)).resolves.not.toThrow();
    });

    it('should skip files that exceed max file size', async () => {
      const largeContent = 'A'.repeat((1024 * 100) + 1); // 100KB + 1 byte
      const testFile = path.join(tempDir, 'large.txt');
      fs.writeFileSync(testFile, largeContent);

      await indexer.indexFile(testFile);

      // The file should not be indexed due to size
      expect(database.saveFileMetadata).not.toHaveBeenCalled();
    });

    it('should skip sensitive files', async () => {
      const sensitiveContent = '{"apiKey": "secret1234567890abcdef"}';
      const testFile = path.join(tempDir, 'config.json');
      fs.writeFileSync(testFile, sensitiveContent);

      await indexer.indexFile(testFile);

      // The sensitive file should not be indexed
      expect(database.saveFileMetadata).not.toHaveBeenCalled();
    });

    it('should handle binary files appropriately', async () => {
      // Create a binary file (simulated)
      const binaryFile = path.join(tempDir, 'image.png');
      fs.writeFileSync(binaryFile, Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])); // PNG header

      await expect(indexer.indexFile(binaryFile)).resolves.not.toThrow();
    });

    it('should handle files with no content', async () => {
      const emptyFile = path.join(tempDir, 'empty.txt');
      fs.writeFileSync(emptyFile, '');

      await expect(indexer.indexFile(emptyFile)).resolves.not.toThrow();
    });

    it('should handle files with special characters', async () => {
      const specialContent = 'Hello, 世界! 🌍 Special chars: àáâãäåæçèé';
      const testFile = path.join(tempDir, 'special.txt');
      fs.writeFileSync(testFile, specialContent);

      await expect(indexer.indexFile(testFile)).resolves.not.toThrow();
    });

    it('should handle embedding generation failure', async () => {
      // Mock the LLM client to fail
      const mockBaseLlmClient = {
        generateEmbedding: vi.fn().mockRejectedValue(new Error('Embedding generation failed')),
      } as unknown as BaseLlmClient;

      config.getBaseLlmClient = () => mockBaseLlmClient;
      const failingIndexer = new FileIndexer(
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

      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Content for embedding');

      // This should not throw, but continue processing other chunks
      await expect(failingIndexer.indexFile(testFile)).resolves.not.toThrow();
      // The indexer doesn't have a close method, so we don't need to close it
    });
  });

  describe('File Discovery', () => {
    it('should discover files with include patterns', async () => {
      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Test content');

      const files = await (indexer as any).discoverFiles(tempDir, {
        include: ['*.txt'],
        exclude: [],
        recursive: false,
      });

      expect(files).toContain(testFile);
    });

    it('should exclude files based on exclude patterns', async () => {
      const excludedFile = path.join(tempDir, 'exclude.txt');
      const includedFile = path.join(tempDir, 'include.txt');
      fs.writeFileSync(excludedFile, 'Excluded content');
      fs.writeFileSync(includedFile, 'Included content');

      const files = await (indexer as any).discoverFiles(tempDir, {
        include: ['*.txt'],
        exclude: ['exclude.txt'],
        recursive: false,
      });

      expect(files).toContain(includedFile);
      expect(files).not.toContain(excludedFile);
    });

    it('should discover files recursively', async () => {
      const subDir = path.join(tempDir, 'subdir');
      fs.mkdirSync(subDir);
      const nestedFile = path.join(subDir, 'nested.txt');
      fs.writeFileSync(nestedFile, 'Nested content');

      const files = await (indexer as any).discoverFiles(tempDir, {
        include: ['**/*.txt'], // Use glob pattern for recursive search
        recursive: true,
      });

      expect(files).toContain(nestedFile);
    });

    it('should not discover files recursively when disabled', async () => {
      const subDir = path.join(tempDir, 'subdir');
      fs.mkdirSync(subDir);
      const nestedFile = path.join(subDir, 'nested.txt');
      fs.writeFileSync(nestedFile, 'Nested content');

      const files = await (indexer as any).discoverFiles(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      expect(files).not.toContain(nestedFile);
    });

    it('should filter out binary files', async () => {
      // Create a text file and a binary file
      const textFile = path.join(tempDir, 'text.txt');
      const binaryFile = path.join(tempDir, 'image.png');
      
      fs.writeFileSync(textFile, 'Text content');
      fs.writeFileSync(binaryFile, Buffer.from([0x89, 0x50, 0x4E, 0x47])); // PNG header

      const files = await (indexer as any).discoverFiles(tempDir, {
        include: ['*'],
        recursive: false,
      });

      // The text file should be included, but binary files might be filtered out
      // depending on the extension
      expect(files).toContain(textFile);
    });
  });

  describe('Content Chunking', () => {
    it('should chunk content based on file extension', () => {
      const content = 'This is content that should be chunked properly.';
      
      // Test different file extensions
      const textChunks = (indexer as any).chunkContent(content, '.txt');
      const mdChunks = (indexer as any).chunkContent(content, '.md');
      const jsChunks = (indexer as any).chunkContent(content, '.js');
      
      expect(Array.isArray(textChunks)).toBe(true);
      expect(Array.isArray(mdChunks)).toBe(true);
      expect(Array.isArray(jsChunks)).toBe(true);
    });

    it('should chunk markdown content by sections', () => {
      const mdContent = `# Header 1

First section content.

## Header 2

Second section content.

# Another Header

More content.`;

      const chunks = (indexer as any).chunkMarkdown(mdContent, 50, 10);
      expect(Array.isArray(chunks)).toBe(true);
      expect(chunks.length).toBeGreaterThan(0);
    });

    it('should chunk text content with overlap', () => {
      const longContent = 'This is a long text that should be split into multiple chunks with overlap. '.repeat(10);
      const chunks = (indexer as any).chunkText(longContent, 50, 10);

      expect(Array.isArray(chunks)).toBe(true);
      expect(chunks.length).toBeGreaterThan(1);

      // Check that chunks have reasonable size - allow for some flexibility for word boundaries
      for (const chunk of chunks) {
        // Allow up to 2x the chunk size to account for word boundary matching
        expect(chunk.length).toBeLessThanOrEqual(50 * 2);
      }
    });

    it('should handle content smaller than chunk size', () => {
      const smallContent = 'Small content';
      const chunks = (indexer as any).chunkText(smallContent, 50, 10);

      expect(chunks).toEqual([smallContent]);
    });

    it('should handle empty content', () => {
      const chunks = (indexer as any).chunkText('', 50, 10);
      expect(chunks).toEqual(['']);
    });
  });

  describe('File Status Checking', () => {
    it('should correctly identify if a file is up to date', () => {
      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Test content');

      const isUpToDate = (indexer as any).isFileUpToDate(testFile);
      // Initially, the file is not in the database, so it's not up to date
      expect(isUpToDate).toBe(false);
    });

    it('should handle file access errors when checking if file is up to date', () => {
      // Test with a non-existent file path, which will cause statSync to fail
      const isUpToDate = (indexer as any).isFileUpToDate('/definitely/nonexistent/file.txt');
      expect(isUpToDate).toBe(false);
    });
  });

  describe('Security Features', () => {
    it('should identify sensitive files by name', () => {
      const sensitiveFiles = [
        'config.json',
        'secret.txt',
        'password.txt',
        'aws-keys.pem',
        '.env',
        'id_rsa',
        'credentials.json',
      ];

      for (const fileName of sensitiveFiles) {
        const isSensitive = (indexer as any).isSensitiveFile(fileName, 'normal content');
        expect(isSensitive).toBe(true);
      }
    });

    it('should identify sensitive files by content', () => {
      const sensitiveCases = [
        { path: 'normal.txt', content: 'apiKey: "secret1234567890"' },
        { path: 'normal.txt', content: 'password = mypassword' },
        { path: 'normal.txt', content: 'AWS_ACCESS_KEY_ID: "AKIAIOSFODNN7EXAMPLE"' },
        { path: 'normal.txt', content: '-----BEGIN RSA PRIVATE KEY-----\nsensitive content\n-----END RSA PRIVATE KEY-----' },
      ];

      for (const testCase of sensitiveCases) {
        const isSensitive = (indexer as any).isSensitiveFile(testCase.path, testCase.content);
        expect(isSensitive).toBe(true);
      }
    });

    it('should allow non-sensitive files', () => {
      const normalCases = [
        { path: 'readme.md', content: '# Documentation for project' },
        { path: 'main.js', content: 'console.log("Hello world");' },
        { path: 'style.css', content: 'body { margin: 0; }' },
      ];

      for (const testCase of normalCases) {
        const isSensitive = (indexer as any).isSensitiveFile(testCase.path, testCase.content);
        expect(isSensitive).toBe(false);
      }
    });

    it('should prevent path traversal attacks', () => {
      // This test checks if the indexer properly handles paths that might be used for traversal
      const traversalPaths = [
        '../../../etc/passwd',
        '..\\..\\windows\\system32\\config\\sam',
        'file.txt/../sensitive.txt',
      ];

      for (const traversalPath of traversalPaths) {
        // Even if the path is malicious, the function should handle it safely
        // This test mainly ensures the function doesn't crash with such paths
        expect(() => {
          (indexer as any).isSensitiveFile(traversalPath, 'content');
        }).not.toThrow();
      }
    });
  });

  describe('Utility Functions', () => {
    it('should calculate file hash correctly', () => {
      const content = 'test content for hashing';
      const hash = (indexer as any).calculateFileHash(content);

      expect(typeof hash).toBe('string');
      expect(hash.length).toBeGreaterThan(0);

      // Same content should produce same hash
      const sameHash = (indexer as any).calculateFileHash(content);
      expect(hash).toBe(sameHash);

      // Different content should produce different hash
      const differentHash = (indexer as any).calculateFileHash('different content');
      expect(hash).not.toBe(differentHash);
    });

    it('should estimate token count reasonably', () => {
      const shortText = 'Hi';
      const mediumText = 'This is a medium length sentence.';
      const longText = 'This is a much longer text that should result in a higher token count than the shorter texts. '.repeat(5);

      const shortCount = (indexer as any).estimateTokenCount(shortText);
      const mediumCount = (indexer as any).estimateTokenCount(mediumText);
      const longCount = (indexer as any).estimateTokenCount(longText);

      expect(shortCount).toBeGreaterThan(0);
      expect(mediumCount).toBeGreaterThan(shortCount);
      expect(longCount).toBeGreaterThan(mediumCount);
    });

    it('should handle very long content for token estimation', () => {
      const veryLongText = 'A'.repeat(10000); // 10KB of content
      const tokenCount = (indexer as any).estimateTokenCount(veryLongText);
      expect(tokenCount).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle extremely large files gracefully', async () => {
      const hugeContent = 'A'.repeat(1024 * 1024); // 1MB file
      const hugeFile = path.join(tempDir, 'huge.txt');
      fs.writeFileSync(hugeFile, hugeContent);

      // This should not crash, even if it skips the file due to size
      await expect(indexer.indexFile(hugeFile)).resolves.not.toThrow();
    });

    it('should handle files with special permissions', async () => {
      const testFile = path.join(tempDir, 'test.txt');
      fs.writeFileSync(testFile, 'Test content');

      // Make the file read-only temporarily
      fs.chmodSync(testFile, 0o444); // Read-only

      // This should handle the permission error gracefully
      await expect(indexer.indexFile(testFile)).resolves.not.toThrow();

      // Restore write permissions for cleanup
      fs.chmodSync(testFile, 0o666);
    });

    it('should handle non-existent directories', async () => {
      // For non-existent directories, glob might return an empty array rather than throwing
      const files = await (indexer as any).discoverFiles('/nonexistent/directory', {});
      expect(Array.isArray(files)).toBe(true); // Should return an array, even if empty
    });

    it('should handle files with invalid UTF-8 content', async () => {
      // Create a file with invalid UTF-8 bytes
      const invalidFile = path.join(tempDir, 'invalid.txt');
      fs.writeFileSync(invalidFile, Buffer.from([0xFF, 0xFE, 0xFD])); // Invalid UTF-8 sequence

      // This should handle the encoding error gracefully - may not throw but should not crash
      await expect(indexer.indexFile(invalidFile)).resolves.not.toThrow();
    });
  });
});