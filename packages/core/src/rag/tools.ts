/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Config } from '../config/config.js';
import type { ToolInvocation, ToolResult } from '../tools/tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from '../tools/tools.js';
import type { MemoriService } from './memoriService.js';
import { ToolErrorType } from '../tools/tool-error.js';

export interface MemoriQueryToolParams {
  query: string;
  limit?: number;
}

export class MemoriQueryTool extends BaseDeclarativeTool<
  MemoriQueryToolParams,
  ToolResult
> {
  static readonly Name = 'memori_query';
  
  constructor(private memoriService: MemoriService) {
    super(
      MemoriQueryTool.Name,
      'memori_query',
      'Query the Memori RAG system for relevant content. This tool allows querying the Memori RAG system to find relevant content based on semantic similarity. It uses vector embeddings to find the most relevant text chunks from indexed files.',
      Kind.Other,
      {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'The query to search for in the indexed content',
          },
          limit: {
            type: 'number',
            description: 'Maximum number of results to return (default: 10)',
            minimum: 1,
            maximum: 100,
            default: 10,
          },
        },
        required: ['query'],
      },
      false, // isOutputMarkdown
      false, // canUpdateOutput
    );
  }

  protected createInvocation(
    params: MemoriQueryToolParams
  ): ToolInvocation<MemoriQueryToolParams, ToolResult> {
    return new MemoriQueryToolInvocation(this.memoriService, params);
  }
}

class MemoriQueryToolInvocation extends BaseToolInvocation<MemoriQueryToolParams, ToolResult> {
  constructor(
    private memoriService: MemoriService,
    params: MemoriQueryToolParams
  ) {
    super(params);
  }

  getDescription(): string {
    return `Querying Memori RAG with: "${this.params.query}"`;
  }

  async execute(): Promise<ToolResult> {
    try {
      const query = this.params.query;
      const limit = this.params.limit ?? 10;

      // Perform the query
      const results = await this.memoriService.query(query, limit);

      if (results.length === 0) {
        return {
          llmContent: 'No relevant content found in the indexed files.',
          returnDisplay: 'No relevant content found in the indexed files.',
        };
      }

      // Format results for display
      const formattedResults = results.map((chunk, index) => {
        return `Result ${index + 1}:\nFile: ${chunk.fileId}\nContent: ${chunk.content}\n---`;
      }).join('\n');

      return {
        llmContent: formattedResults,
        returnDisplay: formattedResults,
      };
    } catch (error) {
      return {
        llmContent: `Error querying Memori RAG: ${(error as Error).message}`,
        returnDisplay: `Error querying Memori RAG: ${(error as Error).message}`,
        error: {
          message: (error as Error).message,
          type: ToolErrorType.EXECUTION_FAILED,
        },
      };
    }
  }
}

export interface MemoriIndexToolParams {
  path: string;
  include?: string[];
  exclude?: string[];
  recursive?: boolean;
}

export class MemoriIndexTool extends BaseDeclarativeTool<
  MemoriIndexToolParams,
  ToolResult
> {
  static readonly Name = 'memori_index';
  
  constructor(private memoriService: MemoriService) {
    super(
      MemoriIndexTool.Name,
      'memori_index',
      'Index files in a directory for the Memori RAG system. This tool indexes files in a specified directory for the Memori RAG system. It creates embeddings for the content and stores them in the database for later retrieval.',
      Kind.Other,
      {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The directory path to index',
          },
          include: {
            type: 'array',
            items: { type: 'string' },
            description: 'Glob patterns to include (default: all files)',
          },
          exclude: {
            type: 'array',
            items: { type: 'string' },
            description: 'Glob patterns to exclude',
          },
          recursive: {
            type: 'boolean',
            description: 'Whether to index recursively (default: true)',
            default: true,
          },
        },
        required: ['path'],
      },
      false, // isOutputMarkdown
      false, // canUpdateOutput
    );
  }

  protected createInvocation(
    params: MemoriIndexToolParams
  ): ToolInvocation<MemoriIndexToolParams, ToolResult> {
    return new MemoriIndexToolInvocation(this.memoriService, params);
  }
}

class MemoriIndexToolInvocation extends BaseToolInvocation<MemoriIndexToolParams, ToolResult> {
  constructor(
    private memoriService: MemoriService,
    params: MemoriIndexToolParams
  ) {
    super(params);
  }

  getDescription(): string {
    return `Indexing directory: "${this.params.path}"`;
  }

  async execute(): Promise<ToolResult> {
    try {
      const { path, include, exclude, recursive = true } = this.params;

      // Perform the indexing
      const jobId = await this.memoriService.indexDirectory(path, {
        include,
        exclude,
        recursive,
      });

      // Get the job status to return
      const status = this.memoriService.getIndexJobStatus(jobId);

      if (!status) {
        return {
          llmContent: 'Indexing completed but could not retrieve job status.',
          returnDisplay: 'Indexing completed but could not retrieve job status.',
        };
      }

      const result = `Indexing completed with job ID: ${jobId}
Status: ${status.status}
Processed files: ${status.processedFiles}/${status.totalFiles}`;

      return {
        llmContent: result,
        returnDisplay: result,
      };
    } catch (error) {
      return {
        llmContent: `Error indexing directory: ${(error as Error).message}`,
        returnDisplay: `Error indexing directory: ${(error as Error).message}`,
        error: {
          message: (error as Error).message,
          type: ToolErrorType.EXECUTION_FAILED,
        },
      };
    }
  }
}