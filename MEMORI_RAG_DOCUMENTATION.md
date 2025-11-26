# Memori RAG Integration for Qwen Code

## Overview

The Memori RAG (Retrieval-Augmented Generation) integration enhances Qwen Code with semantic search capabilities, allowing you to query your codebase using natural language. Built on Memori's SQL-Native memory engine, this integration provides fast, cost-efficient semantic search without vendor lock-in.

### Key Benefits:
- **Semantic Search**: Find relevant code based on meaning, not just keywords
- **SQL-Native**: Uses familiar SQL databases (SQLite by default) with no vendor lock-in
- **Cost Efficient**: Up to 80-90% cost savings compared to traditional vector databases
- **Private & Secure**: All data remains under your control in local databases
- **Seamless Integration**: Works with existing Qwen Code commands and workflows

## Installation and Setup

### Prerequisites
- Qwen Code v0.3.0 or later
- Node.js 18+ (already required by Qwen Code)

### Setup Process
The Memori RAG integration comes bundled with Qwen Code. No additional installation is required.

### Verification
After installation, verify the integration is available:
```bash
qwen --help
# You should see memori-index and memori-query commands listed
```

## Commands Reference

### `qwen memori-index`

Indexes files in your project for semantic search.

#### Usage
```
qwen memori-index [options]
```

#### Options
- `--path <path>`: Specify a directory path to index (default: current directory)
- `--include <pattern>`: File patterns to include (e.g., `"**/*.ts,**/*.tsx"`)
- `--exclude <pattern>`: File patterns to exclude (e.g., `"node_modules/**,*test*"`)
- `--recursive`: Recursively search subdirectories (default: true)
- `--reset`: Clear existing index before indexing (default: false)
- `--verbose`: Show detailed indexing progress

#### Examples
```bash
# Index all files in current directory
qwen memori-index

# Index only TypeScript files in src directory
qwen memori-index --path ./src --include "**/*.ts"

# Index files from specific folder
qwen memori-index --path ../external-project

# Index with exclusions
qwen memori-index --exclude "node_modules/**,dist/**,*.test.*"
```

### `qwen memori-query`

Queries the indexed project for relevant content.

#### Usage
```
qwen memori-query --query "<search query>"
```

#### Options
- `--query <text>`: The search query
- `--top-k <number>`: Number of results to return (default: 5)
- `--threshold <float>`: Similarity threshold (0.0-1.0, default: 0.5)
- `--output-format <format>`: Output format (text, json, markdown)

#### Examples
```bash
# Search for authentication implementation
qwen memori-query --query "How is user authentication implemented?"

# Get top 10 results with strict matching
qwen memori-query --query "database connection pooling" --top-k 10 --threshold 0.7
```

### `qwen memori-status`

Shows indexing status and statistics.

#### Usage
```
qwen memori-status
```

### `qwen memori-clear`

Clears the current index.

#### Usage
```
qwen memori-clear
```

## Configuration Options

The integration can be configured via your Qwen Code settings file (`settings.json`):

```json
{
  "memori": {
    "enabled": true,
    "indexPath": "./.qwen/memori_index.db",
    "chunkSize": 1000,
    "overlapSize": 200,
    "embeddingModel": "text-embedding-v4",
    "maxFileSize": 1000000,
    "fileFilters": {
      "include": ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx", "**/*.md"],
      "exclude": ["node_modules/**", "dist/**", "build/**", "*.min.js"]
    }
  }
}
```

### Configuration Options Explained

- `enabled`: Whether RAG functionality is enabled (default: true)
- `indexPath`: Path to the SQLite database file for storing embeddings (default: `./.qwen/memori_index.db`)
- `chunkSize`: Size of text chunks for indexing (default: 1000)
- `overlapSize`: Overlap between text chunks (default: 200)
- `embeddingModel`: Model to use for generating embeddings (default: "text-embedding-v4")
- `maxFileSize`: Maximum file size to index in bytes (default: 1000000)
- `fileFilters`: Include/exclude patterns for file indexing

## Usage Examples

### Example 1: Finding Implementation Details
```bash
# Index your project first
qwen memori-index

# Then ask natural language questions about your code
qwen -p "Show me how user authentication is implemented"
```

### Example 2: Locating Specific Functions
```bash
# Find all references to a specific function
qwen memori-query --query "find all usages of createUser function"
```

### Example 3: Understanding Architecture
```bash
# Get an understanding of your project's architecture
qwen -p "Explain the data flow between the frontend and backend services"
```

### Example 4: Documentation Search
```bash
# Search specifically in documentation files
qwen memori-index --include "**/*.md,**/*.txt" --exclude "node_modules/**"
qwen memori-query --query "how to deploy the application"
```

## Integration with Existing Features

### Automatic Indexing
During normal Qwen Code usage, the system can automatically maintain an index of recently accessed files:

```
qwen -p "Fix the bug in the user service where registration fails" --autofocus
```

The system will automatically index relevant files before responding to your query.

### File Commands Integration
RAG results can be combined with existing file commands:

```
# First search for relevant files
qwen memori-query --query "file upload functionality"

# Then use the results with existing tools
qwen -p "Review the file upload implementation in the files I just found"
```

### Context Awareness
The integration respects your existing context settings and ignore files (`.gitignore`, `.qwenignore`).

## Security Considerations

### Sensitive Data Filtering
The integration automatically filters out sensitive files:
- Files containing "secret", "password", "token", "key" in the name
- Files in common secret directories (`.ssh/`, `.aws/`, etc.)
- Files matching patterns in your ignore files

### Path Validation
All file path operations are validated to prevent directory traversal attacks.

### Privacy
All indexing occurs locally on your machine. No project data is sent to external services unless you specifically configure cloud embedding providers.

## Performance Guidelines

### Best Practices
- **Selective Indexing**: Use `--include` and `--exclude` options to index only relevant files
- **Incremental Updates**: Regular small indexing operations rather than occasional large ones
- **Appropriate Models**: Choose embedding models that balance accuracy and cost for your needs

### Resource Management
- Indexing uses moderate CPU and memory resources
- For large projects, consider scheduling indexing during off-peak hours
- Monitor database size growth over time

### Index Optimization
- Periodically clear and rebuild indexes for stale projects
- Use appropriate chunk sizes based on your typical query patterns
- Consider using semantic filters when possible to reduce noise

## Troubleshooting Guide

### Common Issues and Solutions

**Issue**: "Index operation fails with database locked error"
- **Solution**: Another Qwen Code process may be accessing the database. Close other instances and retry.

**Issue**: "Query returns no results despite matching content"
- **Solution**: The index may be outdated. Run `qwen memori-index` to update the index.

**Issue**: "Embedding API quota exceeded"
- **Solution**: Check your embedding provider's quota and billing settings, consider using a local embedding model.

**Issue**: "Index operation takes too long"
- **Solution**: Use more specific include/exclude patterns to limit the number of files indexed.

### Debugging Commands
```bash
# Verbose indexing to identify problematic files
qwen memori-index --verbose

# Check index status and statistics
qwen memori-status

# Clear and rebuild index
qwen memori-clear && qwen memori-index
```

## Architecture and Technical Details

### System Architecture
```
┌─────────────────┐    ┌──────────────────┐    ┌──────────────┐
│   Qwen Code     │    │   Memori RAG     │    │   SQLite     │
│   Interface     │◄──►│   Integration    │◄──►│   Database   │
└─────────────────┘    └──────────────────┘    └──────────────┘
                                │
                   ┌─────────────────────────┐
                   │    File Indexer         │
                   │   (discovers & chunks)  │
                   └─────────────────────────┘
                                │
                   ┌─────────────────────────┐
                   │   Embedding Generator   │
                   │  (creates vectors from   │
                   │      content)           │
                   └─────────────────────────┘
```

### Data Flow
1. **Indexing Phase**:
   - FileIndexer discovers files based on patterns and ignore rules
   - Content is chunked into appropriately sized segments
   - Embeddings are generated for each chunk
   - Results are stored in SQLite database

2. **Query Phase**:
   - Natural language query is converted to embedding
   - Vector similarity search identifies relevant chunks
   - Relevant content is returned to Qwen Code

### Technical Components
- **MemoriService**: Central coordinator managing indexing and queries
- **FileIndexer**: Handles file discovery, change detection, and content extraction
- **Database Layer**: SQLite-based persistence with schema migrations
- **Tool Integration**: Seamless integration with existing Qwen Code tooling

### Security Features
- Path traversal protection
- Sensitive data filtering
- User-controlled privacy settings
- Local-only processing by default

---

This documentation provides a comprehensive overview of the Memori RAG integration, covering everything from basic usage to advanced configuration and troubleshooting. The integration enhances Qwen Code with powerful semantic search capabilities while maintaining the same ease of use and security that users expect from the platform.