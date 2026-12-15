import { ml_kem768 } from "@noble/post-quantum/ml-kem";

export function kemEncapsulation(publicKey: Uint8Array) {
  return ml_kem768.encapsulate(publicKey);
}
