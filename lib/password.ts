import 'server-only';
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** Hash kata laluan: scrypt$<salt hex>$<hash hex> */
export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const h = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${h.toString('hex')}`;
}

export async function verifyPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [algo, saltHex, hashHex] = stored.split('$');
  if (algo !== 'scrypt' || !saltHex || !hashHex) return false;
  const h = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64);
  const want = Buffer.from(hashHex, 'hex');
  return want.length === h.length && timingSafeEqual(want, h);
}

export function checkNewPassword(pw: string) {
  if (pw.length < 6) return 'Kata laluan mesti sekurang-kurangnya 6 aksara.';
  if (pw.length > 72) return 'Kata laluan terlalu panjang (maksimum 72 aksara).';
  return null;
}
