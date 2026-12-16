import { db } from '@/lib/db';
import { body, handle, normMatrik, ok } from '@/lib/api';
import { HttpError, setSession } from '@/lib/session';
import { checkNewPassword, hashPassword, verifyPassword } from '@/lib/password';

const MAX_TRIES = 5, LOCK_MIN = 15;
type Row = { id: string; matrik: string; nama: string; password_hash: string | null; failed_attempts: number; locked_until: string | null };

export async function POST(req: Request) {
  return handle(async () => {
    const sql = db();
    const b = await body<{ mode?: 'login' | 'register'; matrik?: string; password?: string; confirm?: string }>(req);
    const matrik = normMatrik(b.matrik), pw = String(b.password ?? '');
    if (!matrik || !pw) throw new HttpError(400, 'Sila isi no. matrik dan kata laluan.');
    const [s] = await sql<Row[]>`select id, matrik, nama, password_hash, failed_attempts, locked_until from students where matrik = ${matrik}
      and term_id = (select id from terms where is_active)`;

    if (b.mode === 'register') {
      if (!s) throw new HttpError(404, 'No. matrik ini tiada dalam senarai kelas. Semak semula atau hubungi pensyarah.');
      if (s.password_hash) throw new HttpError(409, 'Akaun ini sudah didaftarkan. Sila log masuk. Jika bukan anda yang mendaftar, maklumkan kepada pensyarah.');
      const bad = checkNewPassword(pw);
      if (bad) throw new HttpError(400, bad);
      if (pw !== String(b.confirm ?? '')) throw new HttpError(400, 'Pengesahan kata laluan tidak sama.');
      const hash = await hashPassword(pw);
      const upd = await sql`update students set password_hash = ${hash}, registered_at = now(), last_login = now(),
        failed_attempts = 0, locked_until = null where id = ${s.id} and password_hash is null returning id`;
      if (!upd.length) throw new HttpError(409, 'Akaun ini sudah didaftarkan. Sila log masuk.');
      await setSession({ role: 'student', sid: s.id, matrik: s.matrik, nama: s.nama }, 24 * 14);
      return ok({ nama: s.nama });
    }

    if (!s) throw new HttpError(401, 'No. matrik atau kata laluan salah.');
    if (!s.password_hash) throw new HttpError(403, 'Akaun belum didaftarkan. Tekan "Daftar kali pertama" untuk cipta kata laluan.');
    if (s.locked_until && new Date(s.locked_until).getTime() > Date.now()) {
      const m = Math.ceil((new Date(s.locked_until).getTime() - Date.now()) / 60000);
      throw new HttpError(429, `Terlalu banyak cubaan salah. Cuba lagi selepas ${m} minit atau minta pensyarah reset kata laluan.`);
    }
    if (!(await verifyPassword(pw, s.password_hash))) {
      const n = (s.failed_attempts || 0) + 1, lock = n >= MAX_TRIES;
      await sql`update students set failed_attempts = ${lock ? 0 : n},
        locked_until = ${lock ? new Date(Date.now() + LOCK_MIN * 60000).toISOString() : null} where id = ${s.id}`;
      throw new HttpError(401, lock ? `Akaun dikunci ${LOCK_MIN} minit kerana terlalu banyak cubaan salah.` : 'No. matrik atau kata laluan salah.');
    }
    await sql`update students set failed_attempts = 0, locked_until = null, last_login = now() where id = ${s.id}`;
    await setSession({ role: 'student', sid: s.id, matrik: s.matrik, nama: s.nama }, 24 * 14);
    return ok();
  });
}
