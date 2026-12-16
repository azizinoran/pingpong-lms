import { db } from '@/lib/db';
import { body, handle, normMatrik, ok } from '@/lib/api';
import { HttpError } from '@/lib/session';
import { requireAdminWrite } from '@/lib/term';

type Body = {
  action: 'import' | 'add' | 'resetPassword' | 'resetQuiz' | 'delete' | 'deleteMany' | 'update' | 'setSex';
  sex?: string | null;
  rows?: { nama?: string; matrik?: string; kumpulan?: string }[];
  id?: string; ids?: string[]; week?: number; nama?: string; matrik?: string; kumpulan?: string;
};

export async function POST(req: Request) {
  return handle(async () => {
    const T = (await requireAdminWrite()).id;
    const b = await body<Body>(req);
    const sql = db();
    const id = String(b.id || '');
    switch (b.action) {
      case 'import': {
        const rows = (b.rows || []).map(r => ({
          nama: String(r.nama ?? '').trim().slice(0, 100),
          matrik: normMatrik(r.matrik).slice(0, 30),
          kumpulan: String(r.kumpulan ?? '').trim().slice(0, 40)
        })).filter(r => r.nama && r.matrik);
        if (!rows.length) throw new HttpError(400, 'Tiada baris sah. Format: Nama, Matrik, Kumpulan');
        if (rows.length > 500) throw new HttpError(400, 'Maksimum 500 pelajar setiap import.');
        const existing = await sql<{ matrik: string }[]>`select matrik from students where term_id = ${T} and matrik in ${sql(rows.map(r => r.matrik))}`;
        const have = new Set(existing.map(e => e.matrik));
        const seen = new Set<string>();
        const fresh = rows.filter(r => !have.has(r.matrik) && !seen.has(r.matrik) && seen.add(r.matrik)).map(r => ({ ...r, term_id: T }));
        const upd = rows.filter(r => have.has(r.matrik));
        await sql.begin(async tx => {
          if (fresh.length) await tx`insert into students ${tx(fresh, 'nama', 'matrik', 'kumpulan', 'term_id')}`;
          for (const r of upd) await tx`update students set nama = ${r.nama}, kumpulan = ${r.kumpulan} where term_id = ${T} and matrik = ${r.matrik}`;
        });
        return ok({ created: fresh.length, updated: upd.length });
      }
      case 'add': {
        const nama = String(b.nama ?? '').trim().slice(0, 100), matrik = normMatrik(b.matrik).slice(0, 30), kumpulan = String(b.kumpulan ?? '').trim().slice(0, 40);
        if (!nama || !matrik) throw new HttpError(400, 'Sila isi nama dan no. matrik.');
        const ins = await sql`insert into students (term_id, nama, matrik, kumpulan) values (${T}, ${nama}, ${matrik}, ${kumpulan})
          on conflict (term_id, matrik) do nothing returning id`;
        if (!ins.length) throw new HttpError(409, `No. matrik ${matrik} sudah wujud dalam senarai sesi ini.`);
        return ok({ id: ins[0].id });
      }
      case 'deleteMany': {
        const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).filter(x => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 500);
        if (!ids.length) throw new HttpError(400, 'Tiada pelajar dipilih.');
        const del = await sql`delete from students where term_id = ${T} and id in ${sql(ids)} returning id`;
        return ok({ count: del.length });
      }
      case 'resetPassword':
        await sql`update students set password_hash = null, registered_at = null, failed_attempts = 0, locked_until = null where id = ${id} and term_id = ${T}`;
        return ok();
      case 'update':
        await sql`update students set nama = ${String(b.nama ?? '').trim().slice(0, 100)}, kumpulan = ${String(b.kumpulan ?? '').trim().slice(0, 40)} where id = ${id} and term_id = ${T}`;
        return ok();
      case 'resetQuiz': {
        const w = Number(b.week);
        if (!(w >= 1 && w <= 14)) throw new HttpError(400, 'Minggu tidak sah');
        const [own] = await sql`select 1 from students where id = ${id} and term_id = ${T}`;
        if (!own) throw new HttpError(404, 'Pelajar tidak ditemui dalam sesi ini.');
        await sql`delete from quiz_attempts where student_id = ${id} and week = ${w}`;
        await sql`delete from quiz_sessions where student_id = ${id} and week = ${w}`;
        return ok();
      }
      case 'setSex': {
        const sex = b.sex === 'L' || b.sex === 'P' ? b.sex : null;
        try { await sql`update students set sex = ${sex} where id = ${id} and term_id = ${T}`; }
        catch (e) {
          if ((e as { code?: string })?.code === '42703') throw new HttpError(400, 'Jalankan db/migrate-09-jantina-pelajar.sql dalam Neon dahulu.');
          throw e;
        }
        return ok();
      }
      case 'delete':
        await sql`delete from students where id = ${id} and term_id = ${T}`;
        return ok();
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
