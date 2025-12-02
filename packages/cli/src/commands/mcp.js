/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { addCommand } from './mcp/add.ts';
import { removeCommand } from './mcp/remove.ts';
import { listCommand } from './mcp/list.ts';
export const mcpCommand = {
    command: 'mcp',
    describe: 'Manage MCP servers',
    builder: (yargs) => yargs
        .command(addCommand)
        .command(removeCommand)
        .command(listCommand)
        .demandCommand(1, 'You need at least one command before continuing.')
        .version(false),
    handler: () => {
        // yargs will automatically show help if no subcommand is provided
        // thanks to demandCommand(1) in the builder.
    },
};
//# sourceMappingURL=mcp.js.map