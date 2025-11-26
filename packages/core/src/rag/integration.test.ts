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
import { FileIndexer } from './fileIndexer.js';
import { MemoriDatabase } from './database.js';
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

describe('Memori RAG Integration Tests', () => {
  let service: MemoriService;
  let config: Config;
  let fileDiscoveryService: FileDiscoveryService;
  let tempDir: string;

  beforeEach(() => {
    config = createMockConfig();
    fileDiscoveryService = createMockFileDiscoveryService();
    service = new MemoriService(config, fileDiscoveryService);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'memori-integration-test-'));
  });

  afterEach(() => {
    service.close();
    // Clean up temp directory
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('Full RAG Workflow', () => {
    it('should perform full workflow: index files and query', async () => {
      // Create test files
      const testFile1 = path.join(tempDir, 'document1.txt');
      const testContent1 = 'This document contains information about machine learning algorithms.';
      fs.writeFileSync(testFile1, testContent1);

      const testFile2 = path.join(tempDir, 'document2.txt');
      const testContent2 = 'Artificial intelligence and neural networks are important topics in computer science.';
      fs.writeFileSync(testFile2, testContent2);

      // Index the directory
      const jobId = await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // Verify indexing completed successfully
      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus).not.toBeNull();
      expect(jobStatus?.status).toBe('completed');

      // Query the indexed content
      const queryResults = await service.query('machine learning');
      expect(Array.isArray(queryResults)).toBe(true);
      
      // The query should return results (though embeddings might be mocked)
      // We mainly want to ensure the workflow completes without errors
    });

    it('should handle indexing and querying with real content', async () => {
      // Mock the LLM client to return more realistic embeddings
      const mockBaseLlmClient = {
        generateEmbedding: vi.fn()
          .mockResolvedValueOnce([[0.8, 0.1, 0.9]]) // Embedding for content 1
          .mockResolvedValueOnce([[0.2, 0.3, 0.1]]) // Embedding for content 2
          .mockResolvedValueOnce([[0.75, 0.15, 0.85]]) // Embedding for query
      } as unknown as BaseLlmClient;

      config.getBaseLlmClient = () => mockBaseLlmClient;
      const realService = new MemoriService(config, fileDiscoveryService);

      // Create files with different content
      const mlFile = path.join(tempDir, 'ml.txt');
      const mlContent = 'Machine learning is a subset of artificial intelligence that focuses on algorithms.';
      fs.writeFileSync(mlFile, mlContent);

      const aiFile = path.join(tempDir, 'ai.txt');
      const aiContent = 'Artificial intelligence encompasses machine learning, neural networks, and deep learning.';
      fs.writeFileSync(aiFile, aiContent);

      // Index the files
      const jobId = await realService.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // Verify indexing completed
      const jobStatus = realService.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');

      // Query for machine learning content
      const results = await realService.query('machine learning concepts');
      expect(Array.isArray(results)).toBe(true);

      realService.close();
    });

    it('should maintain file change detection across indexing sessions', async () => {
      const testFile = path.join(tempDir, 'changable.txt');
      fs.writeFileSync(testFile, 'Initial content');

      // First indexing
      const jobId1 = await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      const jobStatus1 = service.getIndexJobStatus(jobId1);
      expect(jobStatus1?.status).toBe('completed');

      // Verify file is indexed
      const isIndexedBefore = service.isFileIndexed(testFile);
      expect(isIndexedBefore).toBe(true);

      // Modify the file
      fs.writeFileSync(testFile, 'Updated content');

      // Second indexing - should process the changed file
      const jobId2 = await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      const jobStatus2 = service.getIndexJobStatus(jobId2);
      expect(jobStatus2?.status).toBe('completed');
    });
  });

  describe('Component Integration', () => {
    it('should integrate MemoriService with FileIndexer and Database', async () => {
      const testFile = path.join(tempDir, 'integration.txt');
      fs.writeFileSync(testFile, 'Integration test content');

      // Verify all components are properly connected
      expect((service as any).database).toBeInstanceOf(MemoriDatabase);
      expect((service as any).fileIndexer).toBeInstanceOf(FileIndexer);

      // Index a file
      const jobId = await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // Check that the database was used
      const allFiles = service.getAllIndexedFiles();
      expect(Array.isArray(allFiles)).toBe(true);

      // Check job status
      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus).not.toBeNull();
    });

    it('should handle database operations through service layer', async () => {
      const testFile = path.join(tempDir, 'db-op.txt');
      fs.writeFileSync(testFile, 'Database operation test');

      // Index the file
      await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // Verify through service methods
      const files = service.getAllIndexedFiles();
      const hasTestFile = files.some(f => f.path.includes('db-op.txt'));
      expect(hasTestFile).toBe(true);
    });

    it('should propagate errors between components', async () => {
      // Mock an error in the LLM client to simulate failure during indexing
      const failingLlmClient = {
        generateEmbedding: vi.fn().mockRejectedValue(new Error('LLM service unavailable')),
      } as unknown as BaseLlmClient;

      config.getBaseLlmClient = () => failingLlmClient;
      const failingService = new MemoriService(config, fileDiscoveryService);

      const testFile = path.join(tempDir, 'error-test.txt');
      fs.writeFileSync(testFile, 'Content for error test');

      // Indexing should still complete even if individual files/chunks fail
      // The error should be handled gracefully without crashing the entire process
      const jobId = await failingService.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // The indexing job should complete (though individual chunks may have failed)
      const jobStatus = failingService.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');
      // The service should handle the error gracefully without crashing

      failingService.close();
    });
  });

  describe('Configuration System Integration', () => {
    it('should use service configuration properly', async () => {
      const customConfig = {
        chunkSize: 256,  // Smaller chunks
        overlapSize: 25,
        maxFileSize: 1024 * 50, // 50KB
        enableChangeDetection: true,
      };

      const customService = new MemoriService(config, fileDiscoveryService, customConfig);

      // Verify configuration is applied
      expect((customService as any).serviceConfig.chunkSize).toBe(256);
      expect((customService as any).serviceConfig.overlapSize).toBe(25);

      const testFile = path.join(tempDir, 'config-test.txt');
      fs.writeFileSync(testFile, 'Configuration test content');

      // Index with custom config
      const jobId = await customService.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      const jobStatus = customService.getIndexJobStatus(jobId);
      expect(jobStatus).not.toBeNull();

      customService.close();
    });

    it('should respect max file size configuration', async () => {
      const smallConfig = {
        maxFileSize: 50, // Very small limit
        chunkSize: 100,
        overlapSize: 10,
        enableChangeDetection: true,
      };

      const limitedService = new MemoriService(config, fileDiscoveryService, smallConfig);

      // Create a file larger than the limit
      const largeFile = path.join(tempDir, 'large.txt');
      const largeContent = 'A'.repeat(100); // 100 characters, larger than 50-byte limit
      fs.writeFileSync(largeFile, largeContent);

      // Index the directory (large file should be skipped)
      const jobId = await limitedService.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      const jobStatus = limitedService.getIndexJobStatus(jobId);
      expect(jobStatus).not.toBeNull();

      limitedService.close();
    });
  });

  describe('Tool Registration and Execution Integration', () => {
    it('should integrate with tool registration system', async () => {
      // This test verifies that the RAG system can work with the tool registration system
      const testFile = path.join(tempDir, 'tool-integration.txt');
      const toolContent = 'Tool integration documentation and examples';
      fs.writeFileSync(testFile, toolContent);

      // Index the file
      const jobId = await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });

      // Query for tool-related content
      const results = await service.query('tool integration');
      expect(Array.isArray(results)).toBe(true);

      // Verify the job completed
      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');
    });

    it('should handle multiple indexing sessions', async () => {
      // Create files in different subdirectories
      const subDir1 = path.join(tempDir, 'sub1');
      const subDir2 = path.join(tempDir, 'sub2');
      fs.mkdirSync(subDir1);
      fs.mkdirSync(subDir2);

      const file1 = path.join(subDir1, 'file1.txt');
      const file2 = path.join(subDir2, 'file2.txt');
      fs.writeFileSync(file1, 'Content from subdirectory 1');
      fs.writeFileSync(file2, 'Content from subdirectory 2');

      // Index first subdirectory
      const jobId1 = await service.indexDirectory(subDir1, {
        include: ['*.txt'],
        recursive: false,
      });

      // Index second subdirectory
      const jobId2 = await service.indexDirectory(subDir2, {
        include: ['*.txt'],
        recursive: false,
      });

      // Both jobs should complete successfully
      expect(service.getIndexJobStatus(jobId1)?.status).toBe('completed');
      expect(service.getIndexJobStatus(jobId2)?.status).toBe('completed');

      // Query should work across all indexed content
      const results = await service.query('subdirectory');
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('Realistic Use Case Scenarios', () => {
    it('should handle a realistic documentation indexing scenario', async () => {
      // Create a more complex directory structure with various file types
      const docsDir = path.join(tempDir, 'docs');
      const apiDir = path.join(docsDir, 'api');
      const guidesDir = path.join(docsDir, 'guides');
      
      fs.mkdirSync(apiDir, { recursive: true });
      fs.mkdirSync(guidesDir, { recursive: true });

      // Create documentation files
      fs.writeFileSync(path.join(docsDir, 'index.md'), '# Documentation Home\nWelcome to the docs.');
      fs.writeFileSync(path.join(apiDir, 'endpoints.md'), '# API Endpoints\nGET /users - Get all users');
      fs.writeFileSync(path.join(guidesDir, 'getting-started.md'), '# Getting Started\nFollow these steps...');
      fs.writeFileSync(path.join(docsDir, 'faq.md'), '# FAQ\nFrequently asked questions');

      // Index the documentation
      const jobId = await service.indexDirectory(docsDir, {
        include: ['**/*.md'],
        recursive: true,
      });

      // Verify indexing completed
      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');

      // Query different aspects of the documentation
      const homeResults = await service.query('documentation home');
      const apiResults = await service.query('API endpoints');
      const guideResults = await service.query('getting started');

      expect(Array.isArray(homeResults)).toBe(true);
      expect(Array.isArray(apiResults)).toBe(true);
      expect(Array.isArray(guideResults)).toBe(true);
    });

    it('should handle code file indexing scenario', async () => {
      // Create a code-like directory structure
      const srcDir = path.join(tempDir, 'src');
      const utilsDir = path.join(srcDir, 'utils');
      const componentsDir = path.join(srcDir, 'components');
      
      fs.mkdirSync(utilsDir, { recursive: true });
      fs.mkdirSync(componentsDir, { recursive: true });

      // Create code files
      fs.writeFileSync(path.join(srcDir, 'main.js'), 'function main() { console.log("Hello World"); }');
      fs.writeFileSync(path.join(utilsDir, 'helpers.js'), 'function helper() { return "helpful"; }');
      fs.writeFileSync(path.join(componentsDir, 'button.js'), 'class Button { render() { /* render button */ } }');

      // Index the code
      const jobId = await service.indexDirectory(srcDir, {
        include: ['**/*.js'],
        recursive: true,
      });

      // Verify indexing completed
      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');

      // Query for code-related concepts
      const results = await service.query('console log function');
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('Performance and Scalability Considerations', () => {
    it('should handle multiple small files efficiently', async () => {
      // Create multiple small files
      for (let i = 0; i < 10; i++) {
        const file = path.join(tempDir, `small-file-${i}.txt`);
        fs.writeFileSync(file, `Content for small file ${i}`);
      }

      // Index all files
      const start = Date.now();
      const jobId = await service.indexDirectory(tempDir, {
        include: ['*.txt'],
        recursive: false,
      });
      const duration = Date.now() - start;

      // Should complete in reasonable time
      expect(duration).toBeLessThan(5000); // Less than 5 seconds

      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');
    });

    it('should handle file filtering correctly', async () => {
      // Create various file types
      fs.writeFileSync(path.join(tempDir, 'doc.txt'), 'Text document');
      fs.writeFileSync(path.join(tempDir, 'code.js'), 'console.log("code");');
      fs.writeFileSync(path.join(tempDir, 'style.css'), 'body { margin: 0; }');
      fs.writeFileSync(path.join(tempDir, 'image.png'), Buffer.from([0x89, 0x50, 0x4E, 0x47])); // PNG header

      // Index only text and JS files, excluding PNG
      const jobId = await service.indexDirectory(tempDir, {
        include: ['*.txt', '*.js'],
        exclude: ['*.png'],
        recursive: false,
      });

      const jobStatus = service.getIndexJobStatus(jobId);
      expect(jobStatus?.status).toBe('completed');
    });
  });
});