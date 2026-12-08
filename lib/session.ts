import 'server-only';
import { cookies } from 'next/headers';
import { COOKIE, Session, signSession, verifySession } from './jwt';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function getSession() {
  const c = await cookies();
  return verifySession(c.get(COOKIE)?.value);
}

export async function setSession(s: Session, hours: number) {
  const c = await cookies();
  c.set(COOKIE, await signSession(s, hours), {
    httpOnly: true, sameSite: 'lax', path: '/',
    secure: process.env.NODE_ENV === 'production', maxAge: hours * 3600
  });
}

export async function clearSession() {
  const c = await cookies();
  c.delete(COOKIE);
}

export async function requireStudent() {
  const s = await getSession();
  if (!s || s.role !== 'student') throw new HttpError(401, 'Sila log masuk semula.');
  return s;
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s || s.role !== 'admin') throw new HttpError(401, 'Akses pensyarah sahaja.');
  return s;
}
