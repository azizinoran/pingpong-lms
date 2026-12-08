import { db } from '@/lib/db';
import { body, handle, normMatrik, ok } from '@/lib/api';
import { HttpError, setSession } from '@/lib/session';

const MAX_TRIES = 5, LOCK_MIN = 15;
type Row = { id: string; matrik: string; nama: string; pin: string; failed_attempts: number; locked_until: string | null };

export async function POST(req: Request) {
  return handle(async () => {
    const sql = db();
    const b = await body<{ matrik?: string; pin?: string }>(req);
    const matrik = normMatrik(b.matrik), pin = String(b.pin ?? '').trim();
    if (!matrik || !pin) throw new HttpError(400, 'Sila isi no. matrik dan PIN.');
    const [s] = await sql<Row[]>`select id, matrik, nama, pin, failed_attempts, locked_until from students where matrik = ${matrik}`;
    if (!s) throw new HttpError(401, 'No. matrik atau PIN salah.');
    if (s.locked_until && new Date(s.locked_until).getTime() > Date.now()) {
      const m = Math.ceil((new Date(s.locked_until).getTime() - Date.now()) / 60000);
      throw new HttpError(429, `Terlalu banyak cubaan salah. Cuba lagi selepas ${m} minit atau minta pensyarah reset PIN.`);
    }
    if (s.pin !== pin) {
      const n = (s.failed_attempts || 0) + 1, lock = n >= MAX_TRIES;
      await sql`update students set failed_attempts = ${lock ? 0 : n},
        locked_until = ${lock ? new Date(Date.now() + LOCK_MIN * 60000).toISOString() : null} where id = ${s.id}`;
      throw new HttpError(401, lock ? `Akaun dikunci ${LOCK_MIN} minit kerana terlalu banyak cubaan salah.` : 'No. matrik atau PIN salah.');
    }
    await sql`update students set failed_attempts = 0, locked_until = null, last_login = now() where id = ${s.id}`;
    await setSession({ role: 'student', sid: s.id, matrik: s.matrik, nama: s.nama }, 24 * 14);
    return ok();
  });
}
