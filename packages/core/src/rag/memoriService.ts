/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Config } from '../config/config.js';
import type { FileDiscoveryService } from '../services/fileDiscoveryService.js';
import { MemoriDatabase } from './database.js';
import { FileIndexer } from './fileIndexer.js';
import type { EmbeddingChunk } from './database.js';

export interface MemoriServiceConfig {
  chunkSize?: number;
  overlapSize?: number;
  maxFileSize?: number;
  enableChangeDetection?: boolean;
}

export class MemoriService {
  private config: Config;
  private database: MemoriDatabase;
  private fileIndexer: FileIndexer;
  private fileDiscoveryService: FileDiscoveryService;
  private serviceConfig: MemoriServiceConfig;

  constructor(
    config: Config,
    fileDiscoveryService: FileDiscoveryService,
    serviceConfig?: MemoriServiceConfig
  ) {
    this.config = config;
    this.fileDiscoveryService = fileDiscoveryService;
    this.serviceConfig = {
      chunkSize: 512,
      overlapSize: 50,
      maxFileSize: 1024 * 100, // 100KB
      enableChangeDetection: true,
      ...serviceConfig,
    };

    this.database = new MemoriDatabase(config);
    this.fileIndexer = new FileIndexer(
      this.config,
      this.database,
      this.fileDiscoveryService,
      this.serviceConfig
    );
  }

  /**
   * Index files in a directory
   */
  async indexDirectory(
    directoryPath: string,
    options: {
      include?: string[];
      exclude?: string[];
      recursive?: boolean;
      jobId?: number;
    } = {}
  ): Promise<number> {
    const {
      include = [],
      exclude = [],
      recursive = true,
      jobId,
    } = options;

    // Create a new job if no job ID was provided
    const actualJobId = jobId ?? this.database.createIndexJob(0);

    try {
      // Update job status to running
      this.database.updateIndexJob(actualJobId, { status: 'running' });

      // Index the directory
      const result = await this.fileIndexer.indexDirectory(
        directoryPath,
        { include, exclude, recursive },
        actualJobId
      );

      // Update job status to completed
      this.database.updateIndexJob(actualJobId, {
        status: 'completed',
        processedFiles: result.processedFiles,
        totalFiles: result.totalFiles,
      });

      return actualJobId;
    } catch (error) {
      // Update job status to failed
      this.database.updateIndexJob(actualJobId, {
        status: 'failed',
        errorMessage: (error as Error).message,
      });
      throw error;
    }
  }

  /**
   * Query the RAG system for similar content
   */
  async query(query: string, limit: number = 10): Promise<EmbeddingChunk[]> {
    // First, generate an embedding for the query
    const embeddings = await this.config.getBaseLlmClient().generateEmbedding([query]);
    const queryEmbedding = embeddings[0];

    if (!queryEmbedding || queryEmbedding.length === 0) {
      throw new Error('Failed to generate embedding for query');
    }

    // Search for similar embeddings in the database
    const similarChunks = this.database.searchSimilarEmbeddings(queryEmbedding, limit);

    return similarChunks;
  }

  /**
   * Get all indexed files
   */
  getAllIndexedFiles(): { path: string; hash: string; size: number; lastModified: number }[] {
    return this.database.getAllFileMetadata().map(metadata => ({
      path: metadata.path,
      hash: metadata.hash,
      size: metadata.size,
      lastModified: metadata.lastModified,
    }));
  }

  /**
   * Check if a file is indexed and up to date
   */
  isFileIndexed(filePath: string): boolean {
    const metadata = this.database.getFileMetadata(filePath);
    if (!metadata) {
      return false;
    }

    // If change detection is enabled, verify the file hasn't changed
    if (this.serviceConfig.enableChangeDetection) {
      try {
        const fs = require('node:fs');
        const stats = fs.statSync(filePath);
        const currentHash = this.calculateFileHash(filePath);
        
        return metadata.hash === currentHash && metadata.lastModified === stats.mtimeMs;
      } catch {
        // If we can't access the file, assume it's not properly indexed
        return false;
      }
    }

    return true;
  }

  /**
   * Remove a file from the index
   */
  async removeFileFromIndex(filePath: string): Promise<boolean> {
    const metadata = this.database.getFileMetadata(filePath);
    if (!metadata) {
      return false;
    }

    // Delete embeddings associated with the file
    const deletedEmbeddings = this.database.deleteEmbeddingsByFileId(metadata.id);

    // Delete the file metadata
    const deletedFile = this.database.deleteFileMetadata(filePath);

    return deletedFile && deletedEmbeddings;
  }

  /**
   * Get indexing job status
   */
  getIndexJobStatus(jobId: number): {
    status: 'pending' | 'running' | 'completed' | 'failed';
    totalFiles: number;
    processedFiles: number;
    errorMessage?: string;
  } | null {
    const job = this.database.getIndexJob(jobId);
    if (!job) {
      return null;
    }

    return {
      status: job.status,
      totalFiles: job.totalFiles,
      processedFiles: job.processedFiles,
      errorMessage: job.errorMessage,
    };
  }

  /**
   * Get all indexing jobs
   */
  getAllIndexJobs(): {
    id: number;
    status: 'pending' | 'running' | 'completed' | 'failed';
    totalFiles: number;
    processedFiles: number;
    createdAt: number;
    updatedAt: number;
    errorMessage?: string;
  }[] {
    return this.database.getAllIndexJobs();
  }

  /**
   * Clear the entire index
   */
  clearIndex(): void {
    // This would delete all embeddings and file metadata
    const allFiles = this.database.getAllFileMetadata();
    for (const file of allFiles) {
      this.database.deleteEmbeddingsByFileId(file.id);
      this.database.deleteFileMetadata(file.path);
    }
  }

  /**
   * Calculate a file hash
   */
  private calculateFileHash(filePath: string): string {
    const fs = require('node:fs');
    const crypto = require('node:crypto');
    
    const content = fs.readFileSync(filePath);
    return crypto.createHash('md5').update(content).digest('hex');
  }

  /**
   * Close the service and release resources
   */
  close(): void {
    this.database.close();
  }
}