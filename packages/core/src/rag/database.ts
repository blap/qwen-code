/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import Database from 'better-sqlite3';
import type { Config } from '../config/config.js';
import path from 'node:path';

export interface FileMetadata {
  id: number;
  path: string;
  hash: string;
  size: number;
  lastModified: number;
  embeddingId?: number;
}

export interface EmbeddingChunk {
  id: number;
  fileId: number;
  content: string;
  embedding: number[]; // Vector array
  chunkIndex: number;
  tokenCount: number;
}

export interface IndexJob {
  id: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  totalFiles: number;
  processedFiles: number;
  createdAt: number;
  updatedAt: number;
  errorMessage?: string;
}

export class MemoriDatabase {
  private db: Database.Database;
  private dbPath: string;

  constructor(config: Config) {
    // Create a database file in the project's temp directory
    this.dbPath = path.join(config.storage.getProjectTempDir(), 'memori_rag.db');
    this.db = new Database(this.dbPath);
    this.initialize();
  }

  private initialize(): void {
    // Enable WAL mode for better concurrency
    this.db.exec('PRAGMA journal_mode = WAL;');
    
    // Create tables with proper schema
    this.createTables();
    
    // Run migrations
    this.runMigrations();
  }

  private createTables(): void {
    // Files table - tracks all indexed files with their metadata
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT NOT NULL UNIQUE,
        hash TEXT NOT NULL,
        size INTEGER NOT NULL,
        last_modified INTEGER NOT NULL,
        created_at INTEGER DEFAULT (unixepoch()),
        updated_at INTEGER DEFAULT (unixepoch())
      )
    `);

    // Embeddings table - stores the embedding vectors
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS embeddings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding BLOB NOT NULL, -- Serialized embedding vector
        chunk_index INTEGER NOT NULL,
        token_count INTEGER NOT NULL,
        created_at INTEGER DEFAULT (unixepoch()),
        FOREIGN KEY (file_id) REFERENCES files (id) ON DELETE CASCADE,
        UNIQUE(file_id, chunk_index)
      )
    `);

    // Index jobs table - tracks indexing operations
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS index_jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        status TEXT NOT NULL DEFAULT 'pending',
        total_files INTEGER NOT NULL DEFAULT 0,
        processed_files INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER DEFAULT (unixepoch()),
        updated_at INTEGER DEFAULT (unixepoch()),
        error_message TEXT
      )
    `);

    // Cache table - for caching embeddings and query results
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        value TEXT NOT NULL,
        expires_at INTEGER,
        created_at INTEGER DEFAULT (unixepoch())
      )
    `);

    // Create indexes for better performance
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_files_path ON files(path);');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_files_hash ON files(hash);');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_embeddings_file_id ON embeddings(file_id);');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_embeddings_chunk_index ON embeddings(chunk_index);');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_cache_key ON cache(key);');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache(expires_at);');
  }

  private runMigrations(): void {
    // Get current user_version
    const versionStmt = this.db.prepare('PRAGMA user_version');
    const result = versionStmt.get() as { user_version: number } | undefined;
    const currentVersion = result?.user_version ?? 0;

    // Migration 1: Initial schema (version 1)
    if (currentVersion < 1) {
      // Schema is already created above
      this.db.exec('PRAGMA user_version = 1;');
    }

    // Migration 2: Add additional indexes or columns (version 2)
    if (currentVersion < 2) {
      // Check if error_message column exists, if not add it
      const columns = this.db.prepare(`
        SELECT name FROM pragma_table_info('index_jobs')
      `).all() as { name: string }[];

      const hasErrorMessageColumn = columns.some(col => col.name === 'error_message');
      if (!hasErrorMessageColumn) {
        this.db.exec('ALTER TABLE index_jobs ADD COLUMN error_message TEXT;');
      }

      this.db.exec('PRAGMA user_version = 2;');
    }

    // Add more migrations as needed
  }

  /**
   * Save a file's metadata to the database
   */
  saveFileMetadata(metadata: Omit<FileMetadata, 'id'>): number {
    const stmt = this.db.prepare(`
      INSERT INTO files (path, hash, size, last_modified)
      VALUES (@path, @hash, @size, @lastModified)
      ON CONFLICT(path) DO UPDATE SET
        hash = excluded.hash,
        size = excluded.size,
        last_modified = excluded.last_modified,
        updated_at = unixepoch()
      RETURNING id
    `);

    const result = stmt.get(metadata) as { id: number } | undefined;
    return result?.id ?? 0; // Return 0 if no result (shouldn't happen in practice)
  }

  /**
   * Get file metadata by path
   */
  getFileMetadata(path: string): FileMetadata | null {
    const stmt = this.db.prepare('SELECT * FROM files WHERE path = ?');
    const row = stmt.get(path) as any;
    if (!row) return null;
    return {
      id: row.id,
      path: row.path,
      hash: row.hash,
      size: row.size,
      lastModified: row.last_modified,
    };
  }

  /**
   * Get all file metadata
   */
  getAllFileMetadata(): FileMetadata[] {
    const stmt = this.db.prepare('SELECT * FROM files ORDER BY updated_at DESC');
    const rows = stmt.all() as any[];
    return rows.map(row => ({
      id: row.id,
      path: row.path,
      hash: row.hash,
      size: row.size,
      lastModified: row.last_modified,
    }));
  }

  /**
   * Delete file metadata by path
   */
  deleteFileMetadata(path: string): boolean {
    const stmt = this.db.prepare('DELETE FROM files WHERE path = ?');
    const result = stmt.run(path);
    return result.changes > 0;
  }

  /**
   * Save embedding chunks for a file
   */
  saveEmbeddingChunks(fileId: number, chunks: Array<{
    content: string;
    embedding: number[];
    chunkIndex: number;
    tokenCount: number
  }>): void {
    const insertStmt = this.db.prepare(`
      INSERT INTO embeddings (file_id, content, embedding, chunk_index, token_count)
      VALUES (@fileId, @content, @embedding, @chunkIndex, @tokenCount)
    `);

    // Use a transaction for better performance
    const transaction = this.db.transaction((chunks: Array<{
      content: string;
      embedding: number[];
      chunkIndex: number;
      tokenCount: number
    }>) => {
      for (const chunk of chunks) {
        // Serialize the embedding array to a buffer
        const embeddingBuffer = Buffer.from(new Float32Array(chunk.embedding).buffer);
        insertStmt.run({
          fileId,
          content: chunk.content,
          embedding: embeddingBuffer,
          chunkIndex: chunk.chunkIndex,
          tokenCount: chunk.tokenCount,
        });
      }
    });

    transaction(chunks);
  }

  /**
   * Get embedding chunks for a file
   */
  getEmbeddingChunks(fileId: number): EmbeddingChunk[] {
    const stmt = this.db.prepare(`
      SELECT id, file_id, content, chunk_index, token_count, embedding
      FROM embeddings
      WHERE file_id = ?
      ORDER BY chunk_index
    `);

    const rows = stmt.all(fileId) as any[];
    return rows.map(row => ({
      id: row.id,
      fileId: row.file_id,
      content: row.content,
      chunkIndex: row.chunk_index,
      tokenCount: row.token_count,
      embedding: Array.from(new Float32Array(row.embedding.buffer)),
    }));
  }

  /**
   * Get embedding chunk by ID
   */
  getEmbeddingChunk(chunkId: number): EmbeddingChunk | null {
    const stmt = this.db.prepare(`
      SELECT id, file_id, content, chunk_index, token_count, embedding
      FROM embeddings
      WHERE id = ?
    `);

    const row = stmt.get(chunkId) as any;
    if (!row) return null;

    return {
      id: row.id,
      fileId: row.file_id,
      content: row.content,
      chunkIndex: row.chunk_index,
      tokenCount: row.token_count,
      embedding: Array.from(new Float32Array(row.embedding.buffer)),
    };
  }

  /**
   * Delete all embeddings for a file
   */
  deleteEmbeddingsByFileId(fileId: number): boolean {
    const stmt = this.db.prepare('DELETE FROM embeddings WHERE file_id = ?');
    const result = stmt.run(fileId);
    return result.changes > 0;
  }

  /**
   * Create a new index job
   */
  createIndexJob(totalFiles: number): number {
    const stmt = this.db.prepare(`
      INSERT INTO index_jobs (status, total_files, processed_files)
      VALUES ('pending', @totalFiles, 0)
      RETURNING id
    `);
    
    const result = stmt.get({ totalFiles }) as { id: number };
    return result.id;
  }

  /**
   * Update an index job
   */
  updateIndexJob(jobId: number, updates: Partial<Omit<IndexJob, 'id'>>): boolean {
    // Map JavaScript property names to database column names
    const columnMap: { [key: string]: string } = {
      errorMessage: 'error_message',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      totalFiles: 'total_files',
      processedFiles: 'processed_files',
      status: 'status',
      id: 'id'
    };

    const setClause = Object.keys(updates)
      .map(key => `${columnMap[key] || key} = @${key}`)
      .join(', ');

    if (!setClause) return false;

    const stmt = this.db.prepare(`
      UPDATE index_jobs
      SET ${setClause}, updated_at = unixepoch()
      WHERE id = @jobId
    `);

    const params = { ...updates, jobId };
    const result = stmt.run(params);
    return result.changes > 0;
  }

  /**
   * Get an index job by ID
   */
  getIndexJob(jobId: number): IndexJob | null {
    const stmt = this.db.prepare('SELECT * FROM index_jobs WHERE id = ?');
    const row = stmt.get(jobId) as any;
    if (!row) return null;

    return {
      id: row.id,
      status: row.status,
      totalFiles: row.total_files,
      processedFiles: row.processed_files,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      errorMessage: row.error_message,
    };
  }

  /**
   * Get all index jobs
   */
  getAllIndexJobs(): IndexJob[] {
    const stmt = this.db.prepare('SELECT * FROM index_jobs ORDER BY created_at DESC');
    const rows = stmt.all() as any[];
    return rows.map(row => ({
      id: row.id,
      status: row.status,
      totalFiles: row.total_files,
      processedFiles: row.processed_files,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      errorMessage: row.error_message,
    }));
  }

  /**
   * Save a value to cache
   */
  setCache(key: string, value: string, ttlSeconds?: number): void {
    const stmt = this.db.prepare(`
      INSERT INTO cache (key, value, expires_at)
      VALUES (@key, @value, CASE WHEN @ttl IS NOT NULL THEN unixepoch() + @ttl ELSE NULL END)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        expires_at = excluded.expires_at,
        created_at = unixepoch()
    `);
    
    stmt.run({ key, value, ttl: ttlSeconds });
  }

  /**
   * Get a value from cache
   */
  getCache(key: string): string | null {
    const stmt = this.db.prepare(`
      SELECT value FROM cache
      WHERE key = ? AND (expires_at IS NULL OR expires_at > unixepoch())
    `);
    
    const row = stmt.get(key) as { value: string } | undefined;
    return row?.value || null;
  }

  /**
   * Delete a value from cache
   */
  deleteCache(key: string): boolean {
    const stmt = this.db.prepare('DELETE FROM cache WHERE key = ?');
    const result = stmt.run(key);
    return result.changes > 0;
  }

  /**
   * Clear expired cache entries
   */
  clearExpiredCache(): number {
    const stmt = this.db.prepare(`
      DELETE FROM cache
      WHERE expires_at IS NOT NULL AND expires_at <= unixepoch()
    `);
    const result = stmt.run();
    return result.changes;
  }

  /**
   * Search for similar embeddings using cosine similarity
   */
  searchSimilarEmbeddings(targetEmbedding: number[], limit: number = 10): EmbeddingChunk[] {
    // For now, we'll implement a basic search using a custom function
    // In a real implementation, we might want to use SQLite's FTS or a proper vector extension
    const allEmbeddings = this.db.prepare(`
      SELECT id, file_id, content, chunk_index, token_count, embedding
      FROM embeddings
    `).all() as any[];

    // Calculate cosine similarity for each embedding
    const similarities = allEmbeddings.map(row => {
      const embedding = Array.from(new Float32Array(row.embedding.buffer));
      const similarity = this.cosineSimilarity(targetEmbedding, embedding);
      return {
        id: row.id,
        fileId: row.file_id,
        content: row.content,
        chunkIndex: row.chunk_index,
        tokenCount: row.token_count,
        embedding,
        similarity,
      };
    });

    // Sort by similarity (descending) and return top results
    similarities.sort((a, b) => b.similarity - a.similarity);

    return similarities
      .slice(0, limit)
      .map(row => ({
        id: row.id,
        fileId: row.fileId,
        content: row.content,
        chunkIndex: row.chunkIndex,
        tokenCount: row.tokenCount,
        embedding: row.embedding,
      }));
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Close the database connection
   */
  close(): void {
    this.db.close();
  }

  /**
   * Get the database path
   */
  getDatabasePath(): string {
    return this.dbPath;
  }
}