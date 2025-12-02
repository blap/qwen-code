import { readdirSync, readFileSync, statSync, writeFileSync } from 'fs';
import { join, extname, dirname } from 'path';

// File extensions to process
const TS_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx'];
const IMPORT_REGEX = /(import\s+|from\s+|require\(\s*["'])((?:\.{1,2}[/\\][^"']*))(["'])/g;

function fixImportPath(fromPath: string, importPath: string): string {
  // Only handle relative imports (starting with ./ or ../)
  if (!importPath.startsWith('./') && !importPath.startsWith('../')) {
    return importPath;
  }

  // If the import already has an extension, return as is
  if (/\.(ts|tsx|js|jsx|mjs|cjs)$/i.test(importPath)) {
    return importPath;
  }

  // Resolve the actual path from the file importing
  const fromDir = dirname(fromPath);
  const resolvedPath = join(fromDir, importPath);

  // Check if the file with .ts extension exists
  const tsPath = resolvedPath + '.ts';
  const tsxPath = resolvedPath + '.tsx';
  const jsPath = resolvedPath + '.js';
  const jsxPath = resolvedPath + '.jsx';
  const mjsPath = resolvedPath + '.mjs';
  const cjsPath = resolvedPath + '.cjs';

  if (statSync(tsPath, { throwIfNoEntry: false })) {
    return importPath + '.ts';
  } else if (statSync(tsxPath, { throwIfNoEntry: false })) {
    return importPath + '.tsx';
  } else if (statSync(jsPath, { throwIfNoEntry: false })) {
    return importPath + '.js';
  } else if (statSync(jsxPath, { throwIfNoEntry: false })) {
    return importPath + '.jsx';
  } else if (statSync(mjsPath, { throwIfNoEntry: false })) {
    return importPath + '.mjs';
  } else if (statSync(cjsPath, { throwIfNoEntry: false })) {
    return importPath + '.cjs';
  }

  // If the path points to a directory with an index.ts or index.js file
  const indexPath = join(resolvedPath, 'index.ts');
  const indexTsxPath = join(resolvedPath, 'index.tsx');
  const indexJsPath = join(resolvedPath, 'index.js');
  const indexJsxPath = join(resolvedPath, 'index.jsx');

  if (statSync(indexPath, { throwIfNoEntry: false })) {
    return importPath + '/index.ts';
  } else if (statSync(indexTsxPath, { throwIfNoEntry: false })) {
    return importPath + '/index.tsx';
  } else if (statSync(indexJsPath, { throwIfNoEntry: false })) {
    return importPath + '/index.js';
  } else if (statSync(indexJsxPath, { throwIfNoEntry: false })) {
    return importPath + '/index.jsx';
  }

  // If none of the extensions exist, return as is
  return importPath;
}

function processFile(filePath: string): void {
  const fileExt = extname(filePath);
  if (!TS_EXTENSIONS.includes(fileExt)) {
    return;
  }

  const content = readFileSync(filePath, 'utf8');
  let newContent = content;

  // Create a new regex for each file to avoid lastIndex issues
  const regex = new RegExp(IMPORT_REGEX.source, 'g');

  let currentMatch;
  while ((currentMatch = regex.exec(content)) !== null) {
    const [fullMatch, , path] = currentMatch;  // Extract fullMatch (index 0) and path (index 2), skip importKeyword (index 1) and quote (index 3)

    const fixedPath = fixImportPath(filePath, path);

    // Only update if the path was actually changed
    if (fixedPath !== path) {
      const newMatch = fullMatch.replace(path, fixedPath);
      newContent = newContent.replace(fullMatch, newMatch);
      console.log(`Fixed import in ${filePath}: ${path} -> ${fixedPath}`);
    }
  }

  if (newContent !== content) {
    writeFileSync(filePath, newContent, 'utf8');
    console.log(`Updated imports in: ${filePath}`);
  }
}

function walkDirectory(dir: string): void {
  const items = readdirSync(dir);

  for (const item of items) {
    const fullPath = join(dir, item);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      walkDirectory(fullPath);
    } else {
      processFile(fullPath);
    }
  }
}

console.log('Starting import path fixes...');
walkDirectory(process.cwd());
console.log('Import path fixing complete.');