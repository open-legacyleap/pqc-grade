// SPDX-License-Identifier: Apache-2.0
// Minimal className joiner for the small in-repo UI layer.
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
