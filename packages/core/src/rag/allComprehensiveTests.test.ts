/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import './memoriService.comprehensive.test.js';
import './fileIndexer.comprehensive.test.js';
import './database.comprehensive.test.js';
import './integration.test.js';
import './errorAndSecurity.test.js';

describe('Memori RAG - All Tests Summary', () => {
  it('should have all comprehensive test suites', () => {
    // This is a placeholder test to ensure all test files are included in the test run
    // The actual tests are in the imported files
    expect(true).toBe(true);
  });

  // This file serves as an entry point to run all comprehensive tests
  // When you run tests with this file, it will include all the comprehensive test suites
});