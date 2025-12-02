/**
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { vi, afterEach } from 'vitest';
import type { Credentials } from 'google-auth-library';

// Create a proper mock constructor for OAuth2Client
class MockOAuth2Client {
  constructor(public options?: unknown) {}
  generateAuthUrl = vi.fn();
  getToken = vi.fn();
  setCredentials = vi.fn();
  getAccessToken = vi.fn();
  on = vi.fn();
  credentials: Credentials | null = null;
}

// Create a proper mock constructor for Compute client
class MockComputeClient {
  constructor(public options?: unknown) {}
  getAccessToken = vi.fn();
  credentials: unknown = null;
}

// Mock google-auth-library properly
vi.mock('google-auth-library', async (importOriginal) => {
  const actual: unknown = await importOriginal();

  return {
    ...(actual as object),
    OAuth2Client: MockOAuth2Client,
    Compute: MockComputeClient,
  };
});

// Mock other commonly problematic constructors
vi.mock('openai', async (importOriginal) => {
  const actual: unknown = await importOriginal();

  class MockOpenAIClient {
    constructor(public options?: unknown) {}
    chat = {
      completions: {
        create: vi.fn(),
      },
    };
  }

  return {
    ...(actual as object),
    OpenAI: MockOpenAIClient,
  };
});

// Mock the Client class from @modelcontextprotocol/sdk
vi.mock('@modelcontextprotocol/sdk', () => {
  class MockMcpClient {
    constructor(public options?: unknown) {}
    connect = vi.fn();
    disconnect = vi.fn();
  }

  // Also export other expected types/objects from the module
  return {
    Client: MockMcpClient,
    // Add other exports that might be imported
    Transport: class {},
    Protocol: class {},
    ClientTransport: class {},
  };
});

vi.mock('@modelcontextprotocol/sdk/client', () => {
  class MockMcpClient {
    constructor(public options?: unknown) {}
    connect = vi.fn();
    disconnect = vi.fn();
  }

  return {
    Client: MockMcpClient,
  };
});

// Provide a global mock for DOM elements that might be accessed in node environment
if (typeof window === 'undefined') {
  global.window = {} as unknown as Window & typeof globalThis;
  global.document = {
    createElement: vi.fn(() => ({
      style: {},
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  } as unknown as Document;
  global.console = {
    ...console,
    error: vi.fn(),
    warn: vi.fn(),
    log: vi.fn(),
  };
}

// Mock setTimeout to avoid issues with timers
vi.useFakeTimers();

// Ensure that process.env is properly defined
if (!process.env) {
  process.env = {};
}

// Mock fetch globally if not available
if (!global.fetch) {
  global.fetch = vi.fn();
}

// Mock structuredClone if not available
if (!global.structuredClone) {
  global.structuredClone = (obj: unknown) => JSON.parse(JSON.stringify(obj));
}

// Clean up after each test
afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

// Unset NO_COLOR environment variable to ensure consistent theme behavior between local and CI test runs
if (process.env['NO_COLOR'] !== undefined) {
  delete process.env['NO_COLOR'];
}

// Some dependencies (e.g., undici) expect a global File constructor in Node.
// Provide a minimal shim for test environment if missing.
if (typeof (globalThis as unknown as { File?: unknown }).File === 'undefined') {
  (globalThis as unknown as { File: unknown }).File = class {} as unknown;
}
