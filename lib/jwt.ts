import { SignJWT, jwtVerify } from 'jose';

export type Session =
  | { role: 'student'; sid: string; matrik: string; nama: string }
  | { role: 'admin' };

export const COOKIE = 'pp_session';

function key() {
  const s = process.env.SESSION_SECRET || '';
  if (s.length < 32) throw new Error('SESSION_SECRET mesti sekurang-kurangnya 32 aksara');
  return new TextEncoder().encode(s);
}

export async function signSession(s: Session, hours: number) {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(key());
}

export async function verifySession(token?: string | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.role === 'admin') return { role: 'admin' };
    if (payload.role === 'student' && typeof payload.sid === 'string') {
      return { role: 'student', sid: payload.sid, matrik: String(payload.matrik), nama: String(payload.nama) };
    }
    return null;
  } catch {
    return null;
  }
}
