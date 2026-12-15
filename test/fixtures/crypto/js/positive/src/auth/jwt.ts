import { generateKeyPairSync, createHash, createCipheriv, createECDH } from 'node:crypto';
import jwt from 'jsonwebtoken';
export function keys() {
  return generateKeyPairSync('rsa', { modulusLength: 2048 });
}
export function sign(payload: object, key: string) {
  return jwt.sign(payload, key, { algorithm: 'RS256' });
}
export function hashPassword(password: string) {
  return createHash('md5').update(password).digest('hex');
}
export function encrypt(key: Buffer, data: Buffer) {
  const c = createCipheriv('aes-128-cbc', key, Buffer.from('0000000000000000'));
  return c.update(data);
}
export const ecdh = createECDH('prime256v1');
