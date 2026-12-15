// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the copyable install command contract (change marketing-wow-site):
// the command stays rendered, the copy control copies the exact text, the
// selection fallback works, and success is announced in a live region.

import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { CommandBlock } from "./command-block";

const COMMAND = "npx pqcgrade scan . --out-dir pqcgrade-out";

describe("copyable install command", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("renders the command and a copy control", () => {
    const { container } = render(<CommandBlock command={COMMAND} />);
    expect(container.textContent).toContain(COMMAND);
    expect(container.querySelector("button")?.textContent).toBe("Copy");
    expect(container.querySelector('[role="status"][aria-live="polite"]')).toBeTruthy();
  });

  test("copies the exact command and announces success", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const { container } = render(<CommandBlock command={COMMAND} />);
    fireEvent.click(container.querySelector("button")!);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(COMMAND);
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Command copied to clipboard.",
      );
      expect(container.querySelector("button")?.textContent).toBe("Copied");
    });
  });

  test("falls back to selection copy when the clipboard API is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    const execCommand = vi.fn(() => true);
    (document as unknown as { execCommand: typeof execCommand }).execCommand =
      execCommand;
    const { container } = render(<CommandBlock command={COMMAND} />);
    fireEvent.click(container.querySelector("button")!);
    await waitFor(() => {
      expect(execCommand).toHaveBeenCalledWith("copy");
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Command copied to clipboard.",
      );
    });
  });
});
