// SPDX-License-Identifier: Apache-2.0
// Infrastructure-as-code key-spec extraction (task 4.7; design D2: one
// extractor per surface).
//
// Terraform, CloudFormation and Bicep key specifications are detected at
// regex level (proposal: v1 surfaces): classical key specs (RSA, EC, ECDSA,
// Ed25519) are quantum-vulnerable findings, post-quantum specs are adoption
// credit, RSA below 2048 bits and P-256/AES-128 specs are strength findings.

import type { PathClass } from "../../types.js";
import { extractFromText, type TextExtractionOutput } from "./engine.js";

export interface IacExtractionInput {
  /** Repository-relative path. */
  path: string;
  /** Path class of the file. */
  pathClass: PathClass;
  /** File content. */
  text: string;
}

/** Extract findings from a Terraform, CloudFormation or Bicep file. */
export function extractIac(input: IacExtractionInput): TextExtractionOutput {
  return extractFromText({
    path: input.path,
    pathClass: input.pathClass,
    surface: "iac",
    text: input.text,
  });
}