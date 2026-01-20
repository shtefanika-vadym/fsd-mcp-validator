#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { resolve, dirname, relative, join } from 'path';

// Recursively find all TypeScript files
function findTsFiles(dir) {
  const files = [];
  const entries = readdirSync(dir);

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      files.push(...findTsFiles(fullPath));
    } else if (entry.endsWith('.ts')) {
      files.push(fullPath);
    }
  }

  return files;
}

const files = findTsFiles('./src');

files.forEach(file => {
  let content = readFileSync(file, 'utf-8');
  const fileDir = dirname(resolve(file));
  const srcDir = resolve(process.cwd(), 'src');

  // Find all static imports with 'src/...'
  const importRegex = /from\s+['"]src\/([^'"]+)['"]/g;

  // Find all dynamic imports with 'src/...'
  const dynamicImportRegex = /import\s*\(\s*['"]src\/([^'"]+)['"]\s*\)/g;

  function fixImportPath(importPath) {
    // Calculate the target absolute path
    const targetPath = resolve(srcDir, importPath);

    // Calculate relative path from current file to target
    let relativePath = relative(fileDir, targetPath.replace(/\.js$/, ''));

    // Ensure it starts with ./ or ../
    if (!relativePath.startsWith('.')) {
      relativePath = './' + relativePath;
    }

    // Add .js extension back
    if (!relativePath.endsWith('.js')) {
      relativePath += '.js';
    }

    return relativePath;
  }

  // Fix static imports
  content = content.replace(importRegex, (match, importPath) => {
    return `from '${fixImportPath(importPath)}'`;
  });

  // Fix dynamic imports
  content = content.replace(dynamicImportRegex, (match, importPath) => {
    return `import('${fixImportPath(importPath)}')`;
  });

  writeFileSync(file, content, 'utf-8');
  console.log(`Fixed: ${file}`);
});

console.log(`\nFixed ${files.length} files`);
