import 'server-only';
import { cookies } from 'next/headers';
import { db } from './db';
import { HttpError, requireAdmin, requireStudent } from './session';

export type Term = { id: number; name: string; is_active: boolean; locked: boolean; created_at: string };
export const TERM_COOKIE = 'pp_term';

export async function getTerms() {
  return [...await db()<Term[]>`select id, name, is_active, locked, created_at from terms order by created_at desc, id desc`];
}

/** Sesi yang sedang dilihat oleh pensyarah (pilihan di bahagian atas); lalai: sesi aktif. */
export async function adminTerm(): Promise<Term> {
  const c = await cookies();
  const want = Number(c.get(TERM_COOKIE)?.value) || 0;
  const rows = await db()<Term[]>`select id, name, is_active, locked, created_at from terms
    where id = ${want} or is_active order by (id = ${want}) desc limit 1`;
  if (rows[0]) return rows[0];
  const [any] = await db()<Term[]>`select id, name, is_active, locked, created_at from terms order by id desc limit 1`;
  if (!any) throw new HttpError(500, 'Tiada sesi pengajian. Jalankan db/migrate-06-sesi-pengajian.sql.');
  return any;
}

/** Untuk tindakan yang mengubah data: sesi yang dikunci tidak boleh diubah. */
export async function requireAdminWrite() {
  await requireAdmin();
  const t = await adminTerm();
  if (t.locked) throw new HttpError(423, `${t.name} dikunci. Buka kunci di menu Sesi Pengajian untuk membuat perubahan.`);
  return t;
}

export async function studentTerm(sid: string) {
  const [t] = await db()<Term[]>`select t.id, t.name, t.is_active, t.locked, t.created_at
    from students s join terms t on t.id = s.term_id where s.id = ${sid}`;
  return t || null;
}

/** Hanya pelajar sesi aktif boleh menggunakan LMS. */
export async function requireActiveStudent() {
  const s = await requireStudent();
  const t = await studentTerm(s.sid);
  if (!t?.is_active) throw new HttpError(403, 'Sesi pengajian anda telah tamat. Sila log keluar.');
  return { ...s, tid: t.id };
}
