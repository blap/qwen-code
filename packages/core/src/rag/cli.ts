/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Command } from 'commander';
import type { Config } from '../config/config.js';
import { MemoriService } from './memoriService.js';
import { FileDiscoveryService } from '../services/fileDiscoveryService.js';

export function createMemoriCommand(config: Config): Command {
  const memoriCmd = new Command('memori')
    .description('Memori RAG commands for indexing and querying codebase');

  // memori-index command
  memoriCmd
    .command('index')
    .description('Index files in a directory for RAG')
    .argument('<path>', 'Directory path to index')
    .option('-i, --include <patterns...>', 'Glob patterns to include')
    .option('-e, --exclude <patterns...>', 'Glob patterns to exclude')
    .option('-r, --recursive', 'Index recursively (default: true)', true)
    .option('--no-recursive', 'Do not index recursively')
    .option('-c, --chunk-size <size>', 'Chunk size for text splitting', '512')
    .option('-o, --overlap-size <size>', 'Overlap size between chunks', '50')
    .option('--max-file-size <size>', 'Maximum file size to index (in KB)', '102400')
    .action(async (path, options) => {
      try {
        // Create file discovery service
        const fileDiscoveryService = new FileDiscoveryService(config.getProjectRoot());
        
        // Create Memori service with configuration
        const memoriService = new MemoriService(config, fileDiscoveryService, {
          chunkSize: parseInt(options.chunkSize, 10),
          overlapSize: parseInt(options.overlapSize, 10),
          maxFileSize: parseInt(options.maxFileSize, 10) * 1024, // Convert KB to bytes
          enableChangeDetection: true,
        });

        console.log(`Indexing directory: ${path}`);
        if (options.include) {
          console.log(`Include patterns: ${options.include.join(', ')}`);
        }
        if (options.exclude) {
          console.log(`Exclude patterns: ${options.exclude.join(', ')}`);
        }
        console.log(`Recursive: ${options.recursive}`);
        console.log(`Chunk size: ${options.chunkSize}`);
        console.log(`Overlap size: ${options.overlapSize}`);
        console.log(`Max file size: ${options.maxFileSize} KB`);

        // Perform indexing
        const jobId = await memoriService.indexDirectory(path, {
          include: options.include,
          exclude: options.exclude,
          recursive: options.recursive,
        });

        // Wait for indexing to complete and show progress
        console.log(`Indexing started with job ID: ${jobId}`);
        
        // Poll for job status
        const pollInterval = setInterval(() => {
          const status = memoriService.getIndexJobStatus(jobId);
          if (status) {
            console.log(`Status: ${status.status} | Processed: ${status.processedFiles}/${status.totalFiles}`);
            
            if (status.status === 'completed' || status.status === 'failed') {
              clearInterval(pollInterval);
              if (status.status === 'completed') {
                console.log('Indexing completed successfully!');
              } else {
                console.error(`Indexing failed: ${status.errorMessage}`);
              }
            }
          }
        }, 2000); // Poll every 2 seconds

        // Wait a bit for the job to start
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error('Error during indexing:', error);
        process.exit(1);
      }
    });

  // memori-query command
  memoriCmd
    .command('query')
    .description('Query the indexed content')
    .argument('<query>', 'Query to search for')
    .option('-l, --limit <number>', 'Maximum number of results to return', '10')
    .action(async (query, options) => {
      try {
        // Create file discovery service
        const fileDiscoveryService = new FileDiscoveryService(config.getProjectRoot());
        
        // Create Memori service
        const memoriService = new MemoriService(config, fileDiscoveryService);

        console.log(`Querying: ${query}`);
        console.log(`Limit: ${options.limit}`);

        // Perform query
        const results = await memoriService.query(query, parseInt(options.limit, 10));

        if (results.length === 0) {
          console.log('No results found.');
          return;
        }

        console.log(`Found ${results.length} relevant results:`);
        console.log('---');
        
        for (let i = 0; i < results.length; i++) {
          console.log(`Result ${i + 1}:`);
          console.log(`Content: ${results[i].content.substring(0, 200)}${results[i].content.length > 200 ? '...' : ''}`);
          console.log('---');
        }
      } catch (error) {
        console.error('Error during query:', error);
        process.exit(1);
      }
    });

  // memori-status command
  memoriCmd
    .command('status')
    .description('Show status of indexing jobs')
    .action(async () => {
      try {
        // Create file discovery service
        const fileDiscoveryService = new FileDiscoveryService(config.getProjectRoot());
        
        // Create Memori service
        const memoriService = new MemoriService(config, fileDiscoveryService);

        const jobs = memoriService.getAllIndexJobs();
        
        if (jobs.length === 0) {
          console.log('No indexing jobs found.');
          return;
        }

        console.log('Indexing Jobs:');
        for (const job of jobs) {
          console.log(`ID: ${job.id}`);
          console.log(`Status: ${job.status}`);
          console.log(`Progress: ${job.processedFiles}/${job.totalFiles}`);
          console.log(`Created: ${new Date(job.createdAt * 1000).toISOString()}`);
          console.log(`Updated: ${new Date(job.updatedAt * 1000).toISOString()}`);
          if (job.errorMessage) {
            console.log(`Error: ${job.errorMessage}`);
          }
          console.log('---');
        }
      } catch (error) {
        console.error('Error getting status:', error);
        process.exit(1);
      }
    });

  // memori-list command
  memoriCmd
    .command('list')
    .description('List all indexed files')
    .action(async () => {
      try {
        // Create file discovery service
        const fileDiscoveryService = new FileDiscoveryService(config.getProjectRoot());
        
        // Create Memori service
        const memoriService = new MemoriService(config, fileDiscoveryService);

        const files = memoriService.getAllIndexedFiles();
        
        if (files.length === 0) {
          console.log('No indexed files found.');
          return;
        }

        console.log('Indexed Files:');
        for (const file of files) {
          console.log(`${file.path} (${file.size} bytes, modified: ${new Date(file.lastModified).toISOString()})`);
        }
      } catch (error) {
        console.error('Error listing files:', error);
        process.exit(1);
      }
    });

  return memoriCmd;
}