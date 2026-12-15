import { createHash, createCipheriv, randomBytes } from 'node:crypto';
// generateKeyPairSync('rsa') appears only in a comment
export function etag(body: string) {
  return createHash('md5').update(body).digest('hex'); // cache key
}
export function seal(key: Buffer, data: Buffer) {
  const iv = randomBytes(12);
  return createCipheriv('aes-256-gcm', key, iv).update(data);
}
