/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */

export { DefaultRequestTokenizer } from './requestTokenizer.ts';
import { DefaultRequestTokenizer } from './requestTokenizer.ts';
export { TextTokenizer } from './textTokenizer.ts';
export { ImageTokenizer } from './imageTokenizer.ts';

export type {
  RequestTokenizer,
  TokenizerConfig,
  TokenCalculationResult,
  ImageMetadata,
} from './types.ts';

// Singleton instance for convenient usage
let defaultTokenizer: DefaultRequestTokenizer | null = null;

/**
 * Get the default request tokenizer instance
 */
export function getDefaultTokenizer(): DefaultRequestTokenizer {
  if (!defaultTokenizer) {
    defaultTokenizer = new DefaultRequestTokenizer();
  }
  return defaultTokenizer;
}

/**
 * Dispose of the default tokenizer instance
 */
export async function disposeDefaultTokenizer(): Promise<void> {
  if (defaultTokenizer) {
    await defaultTokenizer.dispose();
    defaultTokenizer = null;
  }
}
