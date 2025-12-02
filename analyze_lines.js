/* eslint-disable no-undef */
// This is a utility script that uses Node.js globals

import fs from 'fs';

const content = fs.readFileSync('packages/cli/src/ui/AppContainer.tsx', 'utf8');
const lines = content.split('\n');

// Getting line 87 (index 86) and line 96 (index 95)
const line87 = lines[86];
const line96 = lines[95];

console.log('Line 87 (index 86):', JSON.stringify(line87));
console.log('Characters at positions in line 87 around column 44:');
for (let i = Math.max(0, 43); i < Math.min(line87.length, 46); i++) {
  console.log(`  ${i}: '${line87[i]}' (char code: ${line87.charCodeAt(i)})`);
}

console.log('\nLine 96 (index 95):', JSON.stringify(line96));
console.log('Characters at positions in line 96 around column 55:');
for (let i = Math.max(0, 54); i < Math.min(line96.length, 57); i++) {
  console.log(`  ${i}: '${line96[i]}' (char code: ${line96.charCodeAt(i)})`);
}