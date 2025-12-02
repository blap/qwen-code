import * as fs from 'fs';
import * as path from 'path';

/**
 * Script to fix common ESLint no-useless-escape errors
 * This script finds and replaces unnecessary escape characters in JS/TS files
 */
function fixEscapeCharactersInFile(filePath: string): boolean {
  const content = fs.readFileSync(filePath, 'utf8');
  let newContent = content;
  
  // Fix common escape character issues
  // Match unnecessary escapes like \. \s \c \i \e etc. within strings
  const escapeRegex = /([^\\])\\([.sScCmMiIuUoOeEgGhHfFvVpPaAtTlLxXzZ])/g;
  const matches = [...content.matchAll(escapeRegex)];
  
  let modified = false;
  for (const match of matches) {
    const originalMatch = match[0];
    const precedingChar = match[1];
    const escapedChar = match[2];
    
    // Only replace if it's truly unnecessary (not inside a regex literal)
    if (!isInRegexContext(content, match.index!)) {
      const replacement = precedingChar + escapedChar;
      newContent = newContent.replace(originalMatch, replacement);
      modified = true;
    }
  }
  
  // Save the file if content was modified
  if (modified) {
    fs.writeFileSync(filePath, newContent, 'utf8');
    console.log(`Fixed escapes in: ${filePath}`);
  }
  
  return modified;
}

/**
 * Helper function to determine if the position is within a regex context
 */
function isInRegexContext(content: string, position: number): boolean {
  // Simplified check: look for surrounding context to determine if it's a regex
  // This would be expanded in a more robust solution
  const prevContext = content.substring(Math.max(0, position - 20), position);
  
  // Common regex patterns that would indicate this is a regex context
  const regexIndicators = [/\w*\.\w+\(/, /\s*=\s*\w*\.\w+/, /\/\w/, /return\s+/, /if\s*\(/, /for\s*\(/];
  
  return regexIndicators.some(indicator => indicator.test(prevContext));
}

/**
 * Recursively process all JS/TS files in a directory
 */
function processDirectory(dirPath: string): void {
  const items = fs.readdirSync(dirPath);
  
  for (const item of items) {
    const itemPath = path.join(dirPath, item);
    const stat = fs.statSync(itemPath);
    
    if (stat.isDirectory()) {
      // Skip node_modules and compiled output directories
      if (item !== 'node_modules' && item !== 'dist' && item !== 'build') {
        processDirectory(itemPath);
      }
    } else if (stat.isFile() && (item.endsWith('.js') || item.endsWith('.ts') || item.endsWith('.tsx'))) {
      try {
        fixEscapeCharactersInFile(itemPath);
      } catch (error) {
        console.error(`Error processing file ${itemPath}:`, error);
      }
    }
  }
}

// Run the script on the packages directory
const packagesDir = path.join(__dirname, '..', 'packages');
if (fs.existsSync(packagesDir)) {
  processDirectory(packagesDir);
} else {
  console.log('Could not find packages directory, using current directory');
  processDirectory(__dirname);
}

console.log('Escape character fixing completed!');