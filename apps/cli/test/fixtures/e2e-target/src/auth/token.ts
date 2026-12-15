// Token handling for the e2e fixture: classical algorithms only.
import { generateKeyPairSync, createHash, createCipheriv } from 'node:crypto';
import jwt from 'jsonwebtoken';

export function signingKeys() {
  return generateKeyPairSync('rsa', { modulusLength: 2048 });
}

export function signToken(payload: object, key: string) {
  return jwt.sign(payload, key, { algorithm: 'RS256' });
}

export function verifyToken(token: string, key: string) {
  return jwt.verify(token, key, { algorithms: ['RS256', 'HS256'] });
}

export function fingerprint(password: string) {
  return createHash('sha1').update(password).digest('hex');
}

export function seal(key: Buffer, data: Buffer) {
  const c = createCipheriv('aes-256-gcm', key, Buffer.from('0000000000000000'));
  return c.update(data);
}