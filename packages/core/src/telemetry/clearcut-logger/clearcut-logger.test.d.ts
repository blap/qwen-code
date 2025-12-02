/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import 'vitest';
import type { EventNames } from './clearcut-logger.js';
import type { EventMetadataKey } from './event-metadata-key.js';
interface CustomMatchers<R = unknown> {
    toHaveMetadataValue: ([key, value]: [EventMetadataKey, string]) => R;
    toHaveEventName: (name: EventNames) => R;
    toHaveMetadataKey: (key: EventMetadataKey) => R;
}
declare module 'vitest' {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface Matchers<T = unknown> extends CustomMatchers<T> {
    }
}
export {};
