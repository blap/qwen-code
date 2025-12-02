/* eslint-disable no-undef, @typescript-eslint/no-require-imports */
// This is a utility script that uses Node.js globals and require() for processing files

const fs = require('fs').promises;
const path = require('path');

async function fixImportExtensions(directory) {
  const files = await getFiles(directory);
  
  for (const file of files) {
    if (file.endsWith('.ts') || file.endsWith('.js')) {
      await fixFileImports(file);
    }
  }
}

async function getFiles(dir) {
  const dirents = await fs.readdir(dir, { withFileTypes: true });
  let files = [];
  for (const dirent of dirents) {
    const fullPath = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      files = files.concat(await getFiles(fullPath));
    } else if (dirent.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

async function fixFileImports(filePath) {
  try {
    let content = await fs.readFile(filePath, 'utf8');
    
    // Replace .ts imports with .js imports
    const updatedContent = content
      .replace(/\.\.\/([^'"]+)\.ts(?=['"])/g, '../$1.js')
      .replace(/\.(\/[^'"]+)\.ts(?=['"])/g, '.$1.js')
      .replace(/from\s+['"](\.{1,2}\/[^'"]+)\.ts['"]/g, "from '$1.js'")
      .replace(/import\s+.*?\s+from\s+['"](\.{1,2}\/[^'"]+)\.ts['"]/g, (match, p1) => {
        return match.replace(`"${p1}.ts"`, `"${p1}.js"`);
      })
      .replace(/import\s+['"](\.{1,2}\/[^'"]+)\.ts['"]/g, (match, p1) => {
        return match.replace(`"${p1}.ts"`, `"${p1}.js"`);
      });

    if (content !== updatedContent) {
      await fs.writeFile(filePath, updatedContent, 'utf8');
      console.log(`Fixed imports in: ${filePath}`);
    }
  } catch (error) {
    console.error(`Error processing file ${filePath}:`, error.message);
  }
}

// Run the fix for the core package
fixImportExtensions('./packages/core/src')
  .then(() => console.log('Done fixing import extensions'))
  .catch(console.error);