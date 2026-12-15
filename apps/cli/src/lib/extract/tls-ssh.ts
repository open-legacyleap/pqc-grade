// SPDX-License-Identifier: Apache-2.0
// TLS and SSH configuration extraction (task 4.6; design D2: one extractor per
// surface).
//
// TLS and SSH configs are rule-driven: the tls-groups / tls-ciphers-kex /
// tls-weak-cipher / tls-pqc and ssh-algorithms / ssh-weak / ssh-pqc rules run
// through the shared engine, expanding group, cipher, host-key and KEX lists
// into one finding per classical algorithm. A line (or file) that declares a
// hybrid or PQC group credits its key-exchange path: the classical component
// is not counted and the exemption is recorded (design D5/D8).

import type { PathClass } from "../../types.js";
import { extractFromText, type TextExtractionOutput } from "./engine.js";
export { sshAlgorithms, tlsCipherKex, tlsGroupAlgorithms } from "./lists.js";

export interface TlsSshExtractionInput {
  /** Repository-relative path. */
  path: string;
  /** Path class of the file. */
  pathClass: PathClass;
  /** Surface: TLS or SSH configuration. */
  surface: "tls-config" | "ssh-config";
  /** File content. */
  text: string;
}

/** Extract findings from a TLS or SSH configuration file. */
export function extractTlsSsh(input: TlsSshExtractionInput): TextExtractionOutput {
  return extractFromText({
    path: input.path,
    pathClass: input.pathClass,
    surface: input.surface,
    text: input.text,
  });
}