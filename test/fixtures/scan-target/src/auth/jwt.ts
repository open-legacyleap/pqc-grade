import { generateKeyPairSync } from "node:crypto";

export function signingKey() {
  return generateKeyPairSync("rsa", { modulusLength: 2048 });
}
