/* global console */
import fs from 'fs';
import path from 'path';

// Verify actual unnecessary escape patterns in the codebase
const getAllSourceFiles = async () => {
  const walk = async (dir) => {
    const files = [];
    const dirents = await fs.promises.readdir(dir, { withFileTypes: true });

    for (const dirent of dirents) {
      const fullPath = path.join(dir, dirent.name);
      if (dirent.isDirectory()) {
        files.push(...await walk(fullPath));
      } else if (dirent.isFile() && /\.(ts|tsx|js|jsx)$/.test(dirent.name)) {
        files.push(fullPath);
      }
    }

    return files;
  };

  return walk('./src');
};

const findActualUnnecessaryEscapes = async () => {
  const sourceFiles = await getAllSourceFiles();
  
  // These are the patterns that ESLint's no-useless-escape rule looks for
  // They identify cases where a backslash is not needed
  const unnecessaryEscapePatterns = [
    /(?<!\\)\\(["'0123456789bBcCdeEfgGhHijJKLMoOpPqQrRsSTuvwWxXzZ])/g,  // Unnecessarily escaping various characters
  ];

  const violations = [];

  for (const file of sourceFiles) {
    const content = await fs.promises.readFile(file, 'utf-8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Check for unnecessary escape patterns
      for (const pattern of unnecessaryEscapePatterns) {
        let match;
        while ((match = pattern.exec(line)) !== null) {
          // This is a more accurate pattern for detecting truly unnecessary escapes
          // that ESLint's no-useless-escape rule would flag
          const context = line.trim();
          if (context.includes('`') && context.includes(match[0]) && 
              !(context.includes('${') && context.includes('}'))) {
            // Skip template literals which may have different escaping rules
            continue;
          }
          
          violations.push({
            file,
            line: i + 1,
            content: line.trim(),
            match: match[0],
            pattern: pattern.toString()
          });
        }
      }
    }
  }

  if (violations.length > 0) {
    console.log(`Found ${violations.length} potential unnecessary escape violations:`);
    violations.forEach(v => {
      console.log(`\nFile: ${v.file}`);
      console.log(`Line: ${v.line}`);
      console.log(`Pattern: ${v.pattern}`);
      console.log(`Content: ${v.content}`);
      console.log(`Match: ${v.match}`);
    });
  } else {
    console.log("No unnecessary escape violations found according to ESLint's no-useless-escape rule!");
  }
};

findActualUnnecessaryEscapes().catch(console.error);