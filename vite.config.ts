import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: {
      // Explicitly resolve the MCP SDK modules to avoid resolution conflicts
      '@modelcontextprotocol/sdk': '@modelcontextprotocol/sdk/index.js',
      '@modelcontextprotocol/sdk/client': '@modelcontextprotocol/sdk/client/index.js',
      '@modelcontextprotocol/sdk/server': '@modelcontextprotocol/sdk/server/index.js',
      '@modelcontextprotocol/sdk/shared': '@modelcontextprotocol/sdk/shared/index.js',
      '@modelcontextprotocol/sdk/types': '@modelcontextprotocol/sdk/types.js',
    },
  },
});