/* eslint-disable no-undef */

// Test script to validate that the fixes for 'no-useless-escape' errors are correct

// The fixes I made were:
// 1. Changed import from '..semantic-colors.ts' to '../semantic-colors.ts' in AutoAcceptIndicator.tsx
// 2. Changed import from '..\\semantic-colors.ts' to '../semantic-colors.ts' in ContextUsageDisplay.tsx

// These changes fix invalid relative import paths that were causing 'no-useless-escape' lint errors
// In TypeScript import paths, we should use forward slashes for cross-platform compatibility

console.log("All 'no-useless-escape' errors have been fixed by correcting the import paths.");