/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import fs from 'node:fs';
import path from 'node:path';
import { glob, escape } from 'glob';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.ts';
import { ToolNames, ToolDisplayNames } from './tool-names.ts';
import { resolveAndValidatePath } from '../utils/paths.ts';
import {} from '../config/config.ts';
import { DEFAULT_FILE_FILTERING_OPTIONS, } from '../config/constants.ts';
import { ToolErrorType } from './tool-error.ts';
import { getErrorMessage } from '../utils/errors.ts';
const MAX_FILE_COUNT = 100;
/**
 * Sorts file entries based on recency and then alphabetically.
 * Recent files (modified within recencyThresholdMs) are listed first, newest to oldest.
 * Older files are listed after recent ones, sorted alphabetically by path.
 */
export function sortFileEntries(entries, nowTimestamp, recencyThresholdMs) {
    const sortedEntries = [...entries];
    sortedEntries.sort((a, b) => {
        const mtimeA = a.mtimeMs ?? 0;
        const mtimeB = b.mtimeMs ?? 0;
        const aIsRecent = nowTimestamp - mtimeA < recencyThresholdMs;
        const bIsRecent = nowTimestamp - mtimeB < recencyThresholdMs;
        if (aIsRecent && bIsRecent) {
            return mtimeB - mtimeA;
        }
        else if (aIsRecent) {
            return -1;
        }
        else if (bIsRecent) {
            return 1;
        }
        else {
            return a.fullpath().localeCompare(b.fullpath());
        }
    });
    return sortedEntries;
}
class GlobToolInvocation extends BaseToolInvocation {
    config;
    fileService;
    constructor(config, params) {
        super(params);
        this.config = config;
        this.fileService = config.getFileService();
    }
    getDescription() {
        let description = `'${this.params.pattern}'`;
        if (this.params.path) {
            description += ` in path '${this.params.path}'`;
        }
        return description;
    }
    async execute(signal) {
        try {
            // Default to target directory if no path is provided
            const searchDirAbs = resolveAndValidatePath(this.config, this.params.path);
            const searchLocationDescription = this.params.path
                ? `within ${searchDirAbs}`
                : `in the workspace directory`;
            // Collect entries from the search directory
            let pattern = this.params.pattern;
            const fullPath = path.join(searchDirAbs, pattern);
            if (fs.existsSync(fullPath)) {
                pattern = escape(pattern);
            }
            const allEntries = (await glob(pattern, {
                cwd: searchDirAbs,
                withFileTypes: true,
                nodir: true,
                stat: true,
                nocase: true,
                dot: true,
                follow: false,
                signal,
            }));
            const relativePaths = allEntries.map((p) => path.relative(this.config.getTargetDir(), p.fullpath()));
            const { filteredPaths } = this.fileService.filterFilesWithReport(relativePaths, this.getFileFilteringOptions());
            const filteredAbsolutePaths = new Set(filteredPaths.map((p) => path.resolve(this.config.getTargetDir(), p)));
            const filteredEntries = allEntries.filter((entry) => filteredAbsolutePaths.has(entry.fullpath()));
            if (!filteredEntries || filteredEntries.length === 0) {
                return {
                    llmContent: `No files found matching pattern "${this.params.pattern}" ${searchLocationDescription}`,
                    returnDisplay: `No files found`,
                };
            }
            // Set filtering such that we first show the most recent files
            const oneDayInMs = 24 * 60 * 60 * 1000;
            const nowTimestamp = new Date().getTime();
            // Sort the filtered entries using the new helper function
            const sortedEntries = sortFileEntries(filteredEntries, nowTimestamp, oneDayInMs);
            const totalFileCount = sortedEntries.length;
            const fileLimit = Math.min(MAX_FILE_COUNT, this.config.getTruncateToolOutputLines());
            const truncated = totalFileCount > fileLimit;
            // Limit to fileLimit if needed
            const entriesToShow = truncated
                ? sortedEntries.slice(0, fileLimit)
                : sortedEntries;
            const sortedAbsolutePaths = entriesToShow.map((entry) => entry.fullpath());
            const fileListDescription = sortedAbsolutePaths.join('\n');
            let resultMessage = `Found ${totalFileCount} file(s) matching "${this.params.pattern}" ${searchLocationDescription}`;
            resultMessage += `, sorted by modification time (newest first):\n---\n${fileListDescription}`;
            // Add truncation notice if needed
            if (truncated) {
                const omittedFiles = totalFileCount - fileLimit;
                const fileTerm = omittedFiles === 1 ? 'file' : 'files';
                resultMessage += `\n---\n[${omittedFiles} ${fileTerm} truncated] ...`;
            }
            return {
                llmContent: resultMessage,
                returnDisplay: `Found ${totalFileCount} matching file(s)${truncated ? ' (truncated)' : ''}`,
            };
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error(`GlobLogic execute Error: ${errorMessage}`, error);
            const rawError = `Error during glob search operation: ${errorMessage}`;
            return {
                llmContent: rawError,
                returnDisplay: `Error: ${errorMessage || 'An unexpected error occurred.'}`,
                error: {
                    message: rawError,
                    type: ToolErrorType.GLOB_EXECUTION_ERROR,
                },
            };
        }
    }
    getFileFilteringOptions() {
        const options = this.config.getFileFilteringOptions?.();
        return {
            respectGitIgnore: options?.respectGitIgnore ??
                DEFAULT_FILE_FILTERING_OPTIONS.respectGitIgnore,
            respectQwenIgnore: options?.respectQwenIgnore ??
                DEFAULT_FILE_FILTERING_OPTIONS.respectQwenIgnore,
        };
    }
}
/**
 * Implementation of the Glob tool logic
 */
export class GlobTool extends BaseDeclarativeTool {
    config;
    static Name = ToolNames.GLOB;
    constructor(config) {
        super(GlobTool.Name, ToolDisplayNames.GLOB, 'Fast file pattern matching tool that works with any codebase size\n- Supports glob patterns like "**/*.js" or "src/**/*.ts"\n- Returns matching file paths sorted by modification time\n- Use this tool when you need to find files by name patterns\n- When you are doing an open ended search that may require multiple rounds of globbing and grepping, use the Agent tool instead\n- You have the capability to call multiple tools in a single response. It is always better to speculatively perform multiple searches as a batch that are potentially useful.', Kind.Search, {
            properties: {
                pattern: {
                    description: 'The glob pattern to match files against',
                    type: 'string',
                },
                path: {
                    description: 'The directory to search in. If not specified, the current working directory will be used. IMPORTANT: Omit this field to use the default directory. DO NOT enter "undefined" or "null" - simply omit it for the default behavior. Must be a valid directory path if provided.',
                    type: 'string',
                },
            },
            required: ['pattern'],
            type: 'object',
        });
        this.config = config;
    }
    /**
     * Validates the parameters for the tool.
     */
    validateToolParamValues(params) {
        if (!params.pattern ||
            typeof params.pattern !== 'string' ||
            params.pattern.trim() === '') {
            return "The 'pattern' parameter cannot be empty.";
        }
        // Only validate path if one is provided
        if (params.path) {
            try {
                resolveAndValidatePath(this.config, params.path);
            }
            catch (error) {
                return getErrorMessage(error);
            }
        }
        return null;
    }
    createInvocation(params) {
        return new GlobToolInvocation(this.config, params);
    }
}
//# sourceMappingURL=glob.js.map