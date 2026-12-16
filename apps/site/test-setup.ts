// SPDX-License-Identifier: Apache-2.0
// Per-file test setup. Vitest runs without globals, so React Testing Library
// cannot register its own afterEach and rendered roots would survive the file:
// react-dom then flushes deferred scheduler work after jsdom has been torn
// down and throws "window is not defined". Unmounting explicitly keeps that
// work inside the environment.

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
