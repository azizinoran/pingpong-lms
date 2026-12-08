import { randomInt } from 'crypto';
import { db } from '@/lib/db';
import { body, handle, normMatrik, ok } from '@/lib/api';
import { HttpError, requireAdmin } from '@/lib/session';

const newPin = () => String(randomInt(1000, 10000));

type Body = {
  action: 'import' | 'resetPin' | 'resetQuiz' | 'delete' | 'update' | 'resetAllPins';
  rows?: { nama?: string; matrik?: string; kumpulan?: string }[];
  id?: string; week?: number; nama?: string; kumpulan?: string;
};

export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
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
        const existing = await sql<{ matrik: string }[]>`select matrik from students where matrik in ${sql(rows.map(r => r.matrik))}`;
        const have = new Set(existing.map(e => e.matrik));
        const seen = new Set<string>();
        const fresh = rows.filter(r => !have.has(r.matrik) && !seen.has(r.matrik) && seen.add(r.matrik)).map(r => ({ ...r, pin: newPin() }));
        const upd = rows.filter(r => have.has(r.matrik));
        await sql.begin(async tx => {
          if (fresh.length) await tx`insert into students ${tx(fresh, 'nama', 'matrik', 'kumpulan', 'pin')}`;
          for (const r of upd) await tx`update students set nama = ${r.nama}, kumpulan = ${r.kumpulan} where matrik = ${r.matrik}`;
        });
        return ok({ created: fresh.length, updated: upd.length });
      }
      case 'resetPin': {
        const pin = newPin();
        await sql`update students set pin = ${pin}, failed_attempts = 0, locked_until = null where id = ${id}`;
        return ok({ pin });
      }
      case 'resetAllPins': {
        const all = await sql<{ id: string }[]>`select id from students`;
        await sql.begin(async tx => {
          for (const s of all) await tx`update students set pin = ${newPin()}, failed_attempts = 0, locked_until = null where id = ${s.id}`;
        });
        return ok({ count: all.length });
      }
      case 'update':
        await sql`update students set nama = ${String(b.nama ?? '').trim().slice(0, 100)}, kumpulan = ${String(b.kumpulan ?? '').trim().slice(0, 40)} where id = ${id}`;
        return ok();
      case 'resetQuiz': {
        const w = Number(b.week);
        if (!(w >= 1 && w <= 14)) throw new HttpError(400, 'Minggu tidak sah');
        await sql`delete from quiz_attempts where student_id = ${id} and week = ${w}`;
        await sql`delete from quiz_sessions where student_id = ${id} and week = ${w}`;
        return ok();
      }
      case 'delete':
        await sql`delete from students where id = ${id}`;
        return ok();
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
