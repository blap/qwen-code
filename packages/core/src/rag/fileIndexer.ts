/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Config } from '../config/config.js';
import type { FileDiscoveryService } from '../services/fileDiscoveryService.js';
import { MemoriDatabase } from './database.js';
import type { MemoriServiceConfig } from './memoriService.js';
import * as path from 'node:path';
import * as fs from 'node:fs';

export interface IndexResult {
  totalFiles: number;
  processedFiles: number;
  skippedFiles: number;
  errorFiles: string[];
}

export class FileIndexer {
  private config: Config;
  private database: MemoriDatabase;
  private fileDiscoveryService: FileDiscoveryService;
  private serviceConfig: MemoriServiceConfig;

  constructor(
    config: Config,
    database: MemoriDatabase,
    fileDiscoveryService: FileDiscoveryService,
    serviceConfig: MemoriServiceConfig
  ) {
    this.config = config;
    this.database = database;
    this.fileDiscoveryService = fileDiscoveryService;
    this.serviceConfig = serviceConfig;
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
    } = {},
    jobId?: number
  ): Promise<IndexResult> {
    const { include = [], exclude = [], recursive = true } = options;

    // Discover files to index
    const files = await this.discoverFiles(directoryPath, { include, exclude, recursive });

    const result: IndexResult = {
      totalFiles: files.length,
      processedFiles: 0,
      skippedFiles: 0,
      errorFiles: [],
    };

    // Update job with total file count if jobId is provided
    if (jobId !== undefined) {
      this.database.updateIndexJob(jobId, { totalFiles: files.length });
    }

    // Process each file
    for (const filePath of files) {
      try {
        const isUpToDate = this.isFileUpToDate(filePath);
        
        if (isUpToDate) {
          result.skippedFiles++;
          this.updateJobProgress(jobId, result);
          continue;
        }

        await this.indexFile(filePath);
        result.processedFiles++;
        
        // Update job progress if jobId is provided
        this.updateJobProgress(jobId, result);
      } catch (error) {
        console.error(`Error indexing file ${filePath}:`, error);
        result.errorFiles.push(filePath);
      }
    }

    return result;
  }

  /**
   * Index a single file
   */
  async indexFile(filePath: string): Promise<void> {
    // Read file content
    const content = fs.readFileSync(filePath, 'utf-8');
    
    // Skip if file is too large
    if (content.length > (this.serviceConfig.maxFileSize || 1024 * 100)) { // 100KB default
      console.warn(`Skipping large file: ${filePath} (${content.length} chars)`);
      return;
    }

    // Check if this is a sensitive file that should be filtered
    if (this.isSensitiveFile(filePath, content)) {
      console.debug(`Skipping sensitive file: ${filePath}`);
      return;
    }

    // Calculate file hash
    const hash = this.calculateFileHash(content);
    const stats = fs.statSync(filePath);

    // Save file metadata
    const fileId = this.database.saveFileMetadata({
      path: filePath,
      hash,
      size: stats.size,
      lastModified: stats.mtimeMs,
    });

    // Delete existing embeddings for this file (in case of re-indexing)
    this.database.deleteEmbeddingsByFileId(fileId);

    // Split content into chunks
    const chunks = this.chunkContent(content, path.extname(filePath));

    // Generate embeddings for each chunk
    const embeddingChunks = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      try {
        // Generate embedding for the chunk
        const embeddings = await this.config.getBaseLlmClient().generateEmbedding([chunk]);
        const embedding = embeddings[0];
        
        if (!embedding || embedding.length === 0) {
          console.warn(`Failed to generate embedding for chunk ${i} of file ${filePath}`);
          continue;
        }

        embeddingChunks.push({
          fileId,
          content: chunk,
          embedding,
          chunkIndex: i,
          tokenCount: this.estimateTokenCount(chunk),
        });
      } catch (error) {
        console.error(`Error generating embedding for chunk ${i} of file ${filePath}:`, error);
        // Continue with other chunks even if one fails
        continue;
      }
    }

    // Save all embedding chunks to database
    if (embeddingChunks.length > 0) {
      this.database.saveEmbeddingChunks(fileId, embeddingChunks);
    }
  }

  /**
   * Discover files to index based on the specified criteria
   */
  private async discoverFiles(
    directoryPath: string,
    options: {
      include?: string[];
      exclude?: string[];
      recursive?: boolean;
    }
  ): Promise<string[]> {
    const { include = [], exclude = [], recursive = true } = options;

    // Use the file discovery service to find files
    // Note: Using a more direct approach since findFiles might not exist on the service
    const fileService = this.config.getFileService();

    // For now, we'll use glob to find files since the FileDiscoveryService might not have findFiles method
    // In a real implementation, you might need to use glob or another file discovery method
    // Use the native glob module to find files
    const { glob } = await import('glob');
    const patterns = include.length > 0 ? include : ['**/*'];
    const allFiles: string[] = [];

    for (const pattern of patterns) {
      const files = await glob(pattern, {
        cwd: directoryPath,
        ignore: [
          ...exclude,
          // Add default exclusions for RAG indexing
          '**/node_modules/**',
          '**/.git/**',
          '**/dist/**',
          '**/build/**',
          '**/*.min.js',
          '**/*.min.css',
          '**/coverage/**',
          '**/tmp/**',
          '**/temp/**',
          '**/logs/**',
          '**/*.log',
          '**/package-lock.json',
          '**/yarn.lock',
          '**/pnpm-lock.yaml',
          '**/bun.lockb',
          '**/*.svg', // Exclude SVG files which can be large and not useful for RAG
          '**/*.ico', // Exclude icon files
          '**/*.png',
          '**/*.jpg',
          '**/*.jpeg',
          '**/*.gif',
          '**/*.webp',
          '**/*.pdf',
          '**/*.zip',
          '**/*.tar',
          '**/*.gz',
          '**/*.rar',
          '**/*.7z',
          // Add binary file extensions
          '**/*.exe',
          '**/*.dll',
          '**/*.so',
          '**/*.dylib',
          '**/*.class',
          '**/*.jar',
          '**/*.war',
          '**/*.bin',
          '**/*.pyc',
          '**/*.pyo',
        ],
        absolute: true,
        nodir: true, // Only return files, not directories
        dot: true, // Include hidden files
      });
      allFiles.push(...files);
    }

    // Filter files based on text content (skip binary files)
    const textFiles = allFiles.filter((filePath: string) => {
      const ext = path.extname(filePath).toLowerCase();
      // Include common text/code file extensions
      return [
        '.txt', '.md', '.markdown', '.rst', '.adoc', // Documentation
        '.js', '.ts', '.jsx', '.tsx', '.mjs', '.cjs', // JavaScript/TypeScript
        '.py', '.pyw', // Python
        '.java', '.class', '.jar', // Java
        '.cpp', '.cxx', '.cc', '.c', '.h', '.hpp', '.hxx', // C/C++
        '.go', // Go
        '.rs', '.rlib', // Rust
        '.php', // PHP
        '.rb', '.gemspec', // Ruby
        '.cs', '.vb', // .NET
        '.html', '.htm', '.xml', '.xhtml', '.xsl', '.xsd', // Markup
        '.css', '.scss', '.sass', '.less', '.styl', // Stylesheets
        '.json', '.jsonc', '.jsonl', // Data
        '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', // Configuration
        '.sql', '.graphql', '.gql', // Database
        '.sh', '.bash', '.zsh', '.fish', // Shell
        '.pl', '.pm', '.t', // Perl
        '.lua', // Lua
        '.dart', // Dart
        '.kt', '.kts', // Kotlin
        '.swift', // Swift
        '.scala', '.sc', // Scala
        '.ex', '.exs', '.eex', // Elixir
        '.clj', '.cljs', '.cljc', '.edn', // Clojure
        '.erl', '.hrl', // Erlang
        '.hs', '.lhs', // Haskell
        '.ml', '.mli', '.mll', '.mly', // OCaml
        '.jl', // Julia
        '.r', '.R', // R
        '.mat', '.m', // MATLAB/Octave
        '.f', '.f90', '.f95', '.f03', '.f08', // Fortran
        '.cob', '.cbl', '.cpy', // COBOL
        '.asm', '.s', // Assembly
        '.rego', // Rego (Open Policy Agent)
        '.tf', '.tfvars', // Terraform
        '.rego', // Open Policy Agent
        '.dockerfile', 'dockerfile', // Docker
        '.env', // Environment files
        '.gitignore', '.gitattributes', '.gitmodules', // Git
        '.editorconfig', '.eslintrc', '.prettierrc', // Configuration
        '.json', '.jsonc', // JSON
        '.xml', // XML
        '.svg', // SVG (though it's XML, it can be very large)
      ].includes(ext);
    });

    return textFiles;
  }

  /**
   * Split content into chunks based on the file type
   */
  private chunkContent(content: string, fileExtension: string): string[] {
    const chunkSize = this.serviceConfig.chunkSize || 512;
    const overlapSize = this.serviceConfig.overlapSize || 50;

    // For different file types, we might want different chunking strategies
    switch (fileExtension.toLowerCase()) {
      case '.md':
      case '.markdown':
        // For markdown, try to split by sections
        return this.chunkMarkdown(content, chunkSize, overlapSize);
      case '.py':
      case '.js':
      case '.ts':
      case '.java':
      case '.cpp':
      case '.c':
      case '.cs':
        // For code files, try to split by functions/classes
        return this.chunkCode(content, chunkSize, overlapSize);
      default:
        // For other files, use a simple character-based split
        return this.chunkText(content, chunkSize, overlapSize);
    }
  }

  /**
   * Chunk markdown content by sections
   */
  private chunkMarkdown(content: string, chunkSize: number, overlapSize: number): string[] {
    // Split by markdown headers first
    const sections = content.split(/^(#+\s.*$)/m);
    const chunks: string[] = [];
    
    for (let i = 0; i < sections.length; i += 2) {
      const header = sections[i] || '';
      const sectionContent = sections[i + 1] || '';
      
      if (header + sectionContent) {
        const combined = header + sectionContent;
        const subChunks = this.chunkText(combined, chunkSize, overlapSize);
        chunks.push(...subChunks);
      }
    }
    
    return chunks;
  }

  /**
   * Chunk code content by functions/classes
   */
  private chunkCode(content: string, chunkSize: number, overlapSize: number): string[] {
    // This is a simplified approach - in a real implementation, we'd want to use
    // proper AST parsing for each language to identify functions, classes, etc.
    
    // For now, we'll just use the text-based approach but with awareness of code structure
    return this.chunkText(content, chunkSize, overlapSize);
  }

  /**
   * Chunk text content by characters
   */
  private chunkText(content: string, chunkSize: number, overlapSize: number): string[] {
    if (content.length <= chunkSize) {
      return [content];
    }

    const chunks: string[] = [];
    let start = 0;

    while (start < content.length) {
      let end = start + chunkSize;

      // If we're not at the end and we have overlap, try to break at a word boundary
      if (end < content.length && overlapSize > 0) {
        // Look for a good breaking point (whitespace, punctuation)
        const searchStart = Math.min(end, content.length - 1);
        let breakPoint = content.lastIndexOf('\n', Math.min(end + 50, content.length - 1)); // Prefer line breaks
        if (breakPoint === -1 || breakPoint <= start) {
          breakPoint = content.lastIndexOf(' ', Math.min(end + 50, content.length - 1)); // Then spaces
        }
        if (breakPoint === -1 || breakPoint <= start) {
          breakPoint = content.lastIndexOf('.', Math.min(end + 50, content.length - 1)); // Then periods
        }
        if (breakPoint > start && breakPoint < end + 50) {
          end = breakPoint + 1; // Include the breaking character
        }
      }

      chunks.push(content.substring(start, end));

      // Move start to the next position, considering overlap
      start = end - overlapSize;
      if (start <= chunks[chunks.length - 1].length - overlapSize) {
        start = end; // No overlap if we'd be repeating content
      }
    }

    return chunks;
  }

  /**
   * Check if a file is up to date (no changes since last index)
   */
  private isFileUpToDate(filePath: string): boolean {
    try {
      const currentStats = fs.statSync(filePath);
      const currentHash = this.calculateFileHash(fs.readFileSync(filePath, 'utf-8'));
      
      const storedMetadata = this.database.getFileMetadata(filePath);
      
      return !!storedMetadata && 
             storedMetadata.hash === currentHash && 
             storedMetadata.lastModified === currentStats.mtimeMs;
    } catch {
      // If we can't access the file or metadata, assume it's not up to date
      return false;
    }
  }

  /**
   * Calculate a hash for file content
   */
  private calculateFileHash(content: string): string {
    const crypto = require('node:crypto');
    return crypto.createHash('md5').update(content).digest('hex');
  }

  /**
   * Estimate token count (very rough approximation)
   */
  private estimateTokenCount(text: string): number {
    // Rough estimation: 1 token ~ 4 characters for English text
    // This is a very rough approximation and should be improved
    return Math.ceil(text.length / 4);
  }

  /**
   * Check if a file is sensitive and should be filtered
   */
  private isSensitiveFile(filePath: string, content: string): boolean {
    // Check for sensitive file names
    const sensitivePatterns = [
      /config\.(js|json|ts|yaml|yml)$/i,
      /secret/i,
      /password/i,
      /credential/i,
      /auth/i,
      /token/i,
      /key/i,
      /private/i,
      /\.env/i,
      /\.pem/i,
      /\.key/i,
      /\.cer/i,
      /\.crt/i,
      /\.p12/i,
      /\.pfx/i,
      /\.pkcs12/i,
      /id_rsa/i,        // SSH private keys
      /id_dsa/i,        // SSH private keys
      /id_ecdsa/i,      // SSH private keys
      /id_ed25519/i,    // SSH private keys
      /\.ssh\//i,       // SSH directory contents
    ];

    const fileName = path.basename(filePath).toLowerCase();
    for (const pattern of sensitivePatterns) {
      if (pattern.test(fileName) || pattern.test(content)) {
        return true;
      }
    }

    // Check for sensitive content patterns
    const sensitiveContentPatterns = [
      /api[_-]?key[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[\w-]{20,}\1/i,  // API keys with value
      /secret[_-]?key[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[\w-]{20,}\1/i,  // Secret keys with value
      /access[_-]?token[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[\w-]{20,}\1/i,  // Access tokens with value
      /bearer[_-]?token[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[\w-]{20,}\1/i,  // Bearer tokens with value
      /password[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[^,\n\r]*\1/i,  // Passwords with value
      /username[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[^,\n\r]*\1/i,  // Usernames with value
      /client[_-]?id[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[\w-]{10,}\1/i,  // Client IDs with value
      /client[_-]?secret[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[\w-]{20,}\1/i,  // Client secrets with value
      /aws[_-]?(access[_-]?)?key[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[A-Z0-9]{20,}\1/i,  // AWS access keys
      /aws[_-]?secret[^\w\n\r]*[:=,][^\w\n\r]*(["']?)[A-Za-z0-9/+]{30,}\1/i,  // AWS secret keys
    ];

    for (const pattern of sensitiveContentPatterns) {
      if (pattern.test(content)) {
        return true;
      }
    }

    // Additional checks for common sensitive files
    const lowerPath = filePath.toLowerCase();
    if (lowerPath.includes('credential') || lowerPath.includes('password') || lowerPath.includes('secret')) {
      return true;
    }

    // Check if file contains common sensitive headers/footers
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmedLine = line.trim().toLowerCase();
      if (
        trimmedLine.includes('BEGIN PRIVATE KEY') ||
        trimmedLine.includes('END PRIVATE KEY') ||
        trimmedLine.includes('BEGIN RSA PRIVATE KEY') ||
        trimmedLine.includes('END RSA PRIVATE KEY') ||
        trimmedLine.includes('BEGIN DSA PRIVATE KEY') ||
        trimmedLine.includes('END DSA PRIVATE KEY') ||
        trimmedLine.includes('BEGIN EC PRIVATE KEY') ||
        trimmedLine.includes('END EC PRIVATE KEY') ||
        trimmedLine.includes('BEGIN OPENSSH PRIVATE KEY') ||
        trimmedLine.includes('END OPENSSH PRIVATE KEY')
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Update job progress in the database
   */
  private updateJobProgress(jobId: number | undefined, result: IndexResult): void {
    if (jobId === undefined) {
      return;
    }

    this.database.updateIndexJob(jobId, {
      processedFiles: result.processedFiles + result.skippedFiles + result.errorFiles.length,
      updatedAt: Date.now(),
    });
  }
}