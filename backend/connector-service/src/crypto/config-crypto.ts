import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALG = 'aes-256-gcm';

function getKey(): Buffer {
  const hex = process.env.CONNECTOR_ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    // dev fallback — 32 zero bytes
    return Buffer.alloc(32, 0);
  }
  return Buffer.from(hex, 'hex');
}

export function encryptConfig(plain: string): string {
  const key = getKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALG, key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // format: iv(24hex) + tag(32hex) + ciphertext(hex)
  return iv.toString('hex') + tag.toString('hex') + encrypted.toString('hex');
}

export function decryptConfig(enc: string): string {
  const key = getKey();
  const iv = Buffer.from(enc.slice(0, 24), 'hex');
  const tag = Buffer.from(enc.slice(24, 56), 'hex');
  const ciphertext = Buffer.from(enc.slice(56), 'hex');
  const decipher = createDecipheriv(ALG, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}
