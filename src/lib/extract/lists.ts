// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 achalaggarwal-leap
//
// Portions of this file are derived from the leapscore project
// (https://github.com/open-legacyleap/leapscore), licensed under the Apache
// License, Version 2.0. Modified for PQC Grade: hybrid-group detection reads
// the compiled engine pattern from the rule data instead of a module-level
// constant; the list-expansion logic is ported unchanged. See THIRD_PARTY.md.
//
// Classical algorithm lists in TLS and SSH configuration directives.

import { engineRegex, loadRules } from "../rules.js";

/** Classical algorithm tokens in a TLS group list. */
export function tlsGroupAlgorithms(list: string): string[] {
  const hybridGroup = engineRegex(loadRules(), "hybridGroup");
  const out = new Set<string>();
  for (const tok of list.split(/[\s:,;'"]+/).filter(Boolean)) {
    const t = tok.toLowerCase();
    if (hybridGroup.test(tok)) continue;
    if (/^(x25519|x448)$/.test(t)) out.add(t === "x25519" ? "X25519" : "X448");
    else if (/^(prime256v1|secp256r1|p-?256|secp384r1|p-?384|secp521r1|p-?521|auto)$/.test(t)) out.add("ECDH");
    else if (/^ffdhe\d+$/.test(t)) out.add("DH");
  }
  return [...out].sort();
}

/** Classical key-exchange families in a TLS cipher string (`!`/`-` exclusions ignored). */
export function tlsCipherKex(list: string): string[] {
  const out = new Set<string>();
  for (const tok of list.split(/[\s:,;'"]+/).filter(Boolean)) {
    if (/^[!-]/.test(tok)) continue;
    if (/ECDHE|EECDH|kECDHE/i.test(tok)) out.add("ECDH");
    else if (/\bDHE|EDH|kDHE/i.test(tok)) out.add("DH");
    else if (/^(?:AES\d*-|DES-CBC3-|RC4-)|kRSA|^RSA$|TLS_RSA_/i.test(tok)) out.add("RSA");
  }
  return [...out].sort();
}

/** Classical algorithms in an SSH algorithm list. */
export function sshAlgorithms(list: string): string[] {
  const out = new Set<string>();
  for (const tok of list.split(/[\s,]+/).filter(Boolean)) {
    const t = tok.toLowerCase();
    if (/mlkem|sntrup/.test(t)) continue;
    if (/^curve25519-sha256/.test(t)) out.add("X25519");
    else if (/^ecdh-sha2-/.test(t)) out.add("ECDH");
    else if (/^diffie-hellman-/.test(t)) out.add("DH");
    else if (/^ecdsa-sha2-|sk-ecdsa/.test(t)) out.add("ECDSA");
    else if (/ssh-ed25519|sk-ssh-ed25519/.test(t)) out.add("Ed25519");
    else if (/ssh-rsa|rsa-sha2-|_rsa_key$/.test(t)) out.add("RSA");
    else if (/ssh-dss|_dsa_key$/.test(t)) out.add("DSA");
    else if (/_ecdsa_key$/.test(t)) out.add("ECDSA");
    else if (/_ed25519_key$/.test(t)) out.add("Ed25519");
  }
  return [...out].sort();
}