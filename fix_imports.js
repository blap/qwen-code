/* eslint-disable no-undef */
// This is a utility script that uses Node.js globals
import fs from 'fs';
import path from 'path';

/**
 * Fixes import statements by replacing backslashes with forward slashes
 * This addresses the "Hexadecimal digit expected" parsing error in JavaScript files
 */
function fixImportStatements(filePath) {
  try {
    // Read the file content
    const content = fs.readFileSync(filePath, 'utf8');

    // Regular expression to find import statements with backslashes
    // This matches: import ... from '...', import(...) from '...', or require('...')
    const backslashImportRegex = /(from\s+['"`][^'`"]*?)\\([^'`"]*?['"`])/g;

    // Replace backslashes with forward slashes in import paths
    const updatedContent = content.replace(backslashImportRegex, (match, beforePath, afterPath) => {
      // Replace backslashes with forward slashes in the path part
      const fixedPath = afterPath.replace(/\\/g, '/');
      return beforePath + '/' + fixedPath;
    });

    // Also handle require statements if they exist
    const requireRegex = /(require\s*\(\s*['"`][^'`"]*?)\\([^'`"]*?['"`]\s*\))/g;
    const finalContent = updatedContent.replace(requireRegex, (match, beforePath, afterPath) => {
      // Replace backslashes with forward slashes in the path part
      const fixedPath = afterPath.replace(/\\/g, '/');
      return beforePath + '/' + fixedPath;
    });

    // Only write the file if there were changes
    if (content !== finalContent) {
      fs.writeFileSync(filePath, finalContent, 'utf8');
      console.log(`Fixed imports in: ${filePath}`);
      return true;
    }
    return false;
  } catch (error) {
    console.error(`Error processing file ${filePath}:`, error.message);
    return false;
  }
}

/**
 * Recursively finds all JavaScript and TypeScript files in a directory
 */
function findJSFiles(directory) {
  const results = [];
  const items = fs.readdirSync(directory);

  for (const item of items) {
    const fullPath = path.join(directory, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      // Skip node_modules and other common directories that don't need processing
      if (item !== 'node_modules' && item !== 'dist' && item !== 'build') {
        results.push(...findJSFiles(fullPath));
      }
    } else if (stat.isFile()) {
      // Only process JavaScript and TypeScript files
      if (/\.(js|jsx|ts|tsx)$/.test(fullPath)) {
        results.push(fullPath);
      }
    }
  }

  return results;
}

/**
 * Main function to fix imports in all JS/TS files in the specified directory
 */
function main() {
  const targetDir = process.argv[2] || './packages/cli/src';

  if (!fs.existsSync(targetDir)) {
    console.error(`Directory does not exist: ${targetDir}`);
    process.exit(1);
  }

  console.log(`Scanning directory: ${targetDir}`);

  const jsFiles = findJSFiles(targetDir);
  console.log(`Found ${jsFiles.length} JavaScript/TypeScript files`);

  let fixedCount = 0;
  for (const file of jsFiles) {
    if (fixImportStatements(file)) {
      fixedCount++;
    }
  }

  console.log(`\nFixed import statements in ${fixedCount} files out of ${jsFiles.length} total files.`);
}

// Run the script
main();