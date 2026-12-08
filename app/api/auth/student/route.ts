import { db, must } from '@/lib/db';
import { body, handle, normMatrik, ok } from '@/lib/api';
import { HttpError, setSession } from '@/lib/session';

const MAX_TRIES = 5, LOCK_MIN = 15;

export async function POST(req: Request) {
  return handle(async () => {
    const b = await body<{ matrik?: string; pin?: string }>(req);
    const matrik = normMatrik(b.matrik), pin = String(b.pin ?? '').trim();
    if (!matrik || !pin) throw new HttpError(400, 'Sila isi no. matrik dan PIN.');
    const s = must(await db().from('students').select('id,matrik,nama,pin,failed_attempts,locked_until').eq('matrik', matrik).maybeSingle()) as
      { id: string; matrik: string; nama: string; pin: string; failed_attempts: number; locked_until: string | null } | null;
    if (!s) throw new HttpError(401, 'No. matrik atau PIN salah.');
    if (s.locked_until && new Date(s.locked_until).getTime() > Date.now()) {
      const m = Math.ceil((new Date(s.locked_until).getTime() - Date.now()) / 60000);
      throw new HttpError(429, `Terlalu banyak cubaan salah. Cuba lagi selepas ${m} minit atau minta pensyarah reset PIN.`);
    }
    if (s.pin !== pin) {
      const n = (s.failed_attempts || 0) + 1;
      await db().from('students').update({
        failed_attempts: n >= MAX_TRIES ? 0 : n,
        locked_until: n >= MAX_TRIES ? new Date(Date.now() + LOCK_MIN * 60000).toISOString() : null
      }).eq('id', s.id);
      throw new HttpError(401, n >= MAX_TRIES ? `Akaun dikunci ${LOCK_MIN} minit kerana terlalu banyak cubaan salah.` : 'No. matrik atau PIN salah.');
    }
    await db().from('students').update({ failed_attempts: 0, locked_until: null, last_login: new Date().toISOString() }).eq('id', s.id);
    await setSession({ role: 'student', sid: s.id, matrik: s.matrik, nama: s.nama }, 24 * 14);
    return ok();
  });
}
