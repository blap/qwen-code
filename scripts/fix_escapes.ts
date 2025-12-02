import * as fs from 'fs';
import * as path from 'path';

/**
 * Script to fix common ESLint no-useless-escape errors
 * This script finds and replaces unnecessary escape characters in JS/TS files
 */


/**
 * Fixes common escape character issues in a single file
 */
function fixEscapeCharactersInFile(filePath: string): boolean {
  const content = fs.readFileSync(filePath, 'utf8');
  let newContent = content;

  // Patterns to match unnecessary escape characters
  // This matches common cases where characters are unnecessarily escaped outside of regex contexts
  const patterns = [
    // Match \. outside of regex context (common in file paths)
    { pattern: /(?<=[^\\])(\\.)(?=(?:[^"'\n])*["'])/g, replacement: '.' },
    // Match \s, \c, \i, \e, etc. outside of regex context (when not part of actual escape sequence)
    { pattern: /(?<!\\)\\([scCSiemMEuUoOvVpPaAtTlLxXzZ])/g, replacement: '$1' },
    // Match other common unnecessary escapes
    { pattern: /(?<=[^\\])\\(["'`])/g, replacement: '$1' }, // Quotes that don't need escaping
  ];

  let modified = false;

  for (const { pattern, replacement } of patterns) {
    const matches = [...content.matchAll(pattern)];
    for (const match of matches) {
      // Additional check to ensure we're not affecting regex literals
      if (!isInRegexContext(content, match.index)) {
        newContent = newContent.replace(pattern, replacement);
        modified = true;
      }
    }
  }

  // Save the file if content was modified
  if (modified) {
    fs.writeFileSync(filePath, newContent, 'utf8');
    console.log(`Fixed unnecessary escapes in: ${filePath}`);
  }

  return modified;
}

/**
 * Helper function to determine if the position is within a regex context
 */
function isInRegexContext(content: string, position: number): boolean {
  if (position === undefined) {
    return false;
  }

  // Look at the surrounding context to determine if this is a regex
  // This is simplified logic and won't catch all cases
  const contextStart = Math.max(0, position - 100);

  // Check for typical regex delimiters nearby
  const beforePos = content.substring(contextStart, position);
  
  // Count quote characters before the position to see if inside a string
  const singleQuotes = (beforePos.match(/'/g) || []).length;
  const doubleQuotes = (beforePos.match(/"/g) || []).length;
  const backticks = (beforePos.match(/`/g) || []).length;

  // Simple logic: if odd number of quotes before pos, probably inside a string
  const inSingleQuoteString = singleQuotes % 2 === 1;
  const inDoubleQuoteString = doubleQuotes % 2 === 1;
  const inTemplateString = backticks % 2 === 1;

  // If inside a string literal, it's not a regex context
  return !inSingleQuoteString && !inDoubleQuoteString && !inTemplateString;
}

/**
 * Recursively process all JS/TS files in a directory
 */
function processDirectory(dirPath: string, fileCount: { count: number } = { count: 0 }): void {
  const items = fs.readdirSync(dirPath);

  for (const item of items) {
    const itemPath = path.join(dirPath, item);
    const stat = fs.statSync(itemPath);

    if (stat.isDirectory()) {
      // Skip node_modules and compiled output directories
      if (item !== 'node_modules' && item !== 'dist' && item !== 'build' && item !== '.git') {
        processDirectory(itemPath, fileCount);
      }
    } else if (stat.isFile() && (item.endsWith('.js') || item.endsWith('.ts') || item.endsWith('.tsx'))) {
      try {
        if (fixEscapeCharactersInFile(itemPath)) {
          fileCount.count++;
        }
      } catch (error) {
        console.error(`Error processing file ${itemPath}:`, error);
      }
    }
  }
}

// Find the packages directory relative to the project root
const projectRoot = path.join(__dirname, '..');
const packagesDir = path.join(projectRoot, 'packages');
const coreDir = path.join(projectRoot, 'core');

if (fs.existsSync(packagesDir)) {
  console.log(`Processing files in packages directory: ${packagesDir}`);
  const fileCount = { count: 0 };
  processDirectory(packagesDir, fileCount);
  console.log(`Processed ${fileCount.count} files in packages.`);
} else {
  console.log('packages directory not found');
}

if (fs.existsSync(coreDir)) {
  console.log(`Processing files in core directory: ${coreDir}`);
  const fileCount = { count: 0 };
  processDirectory(coreDir, fileCount);
  console.log(`Processed ${fileCount.count} files in core.`);
} else {
  console.log('core directory not found');
}

console.log('Escape character fixing completed!');