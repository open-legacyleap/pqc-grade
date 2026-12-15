import { createHash } from "node:crypto";

export function etag(body: string): string {
  const cache_key = createHash("md5").update(body).digest("hex");
  return cache_key;
}
