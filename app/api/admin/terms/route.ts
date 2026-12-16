import { cookies } from 'next/headers';
import { db, isUnique } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError, requireAdmin } from '@/lib/session';
import { TERM_COOKIE } from '@/lib/term';

type B = { action?: string; id?: number; name?: string; from?: number; locked?: boolean };
const name = (x: unknown) => {
  const s = String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (s.length < 3) throw new HttpError(400, 'Sila isi nama sesi, cth: Sesi 1 2027/2028.');
  return s;
};

async function view(id: number) {
  (await cookies()).set(TERM_COOKIE, String(id), { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24 * 180 });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const b = await body<B>(req);
    const sql = db();
    const id = Number(b.id) || 0;
    const get = async (x: number) => {
      const [t] = await sql<{ id: number; name: string; is_active: boolean; locked: boolean }[]>`select id, name, is_active, locked from terms where id = ${x}`;
      if (!t) throw new HttpError(404, 'Sesi tidak ditemui.');
      return t;
    };
    switch (b.action) {
      case 'view':
        await get(id); await view(id);
        return ok();
      case 'create': {
        const n = name(b.name), src = await get(Number(b.from) || 0);
        try {
          const nid = await sql.begin(async tx => {
            const [t] = await tx<{ id: number }[]>`insert into terms (name) values (${n}) returning id`;
            await tx`insert into settings (term_id, min_minutes, watch_percent, coverage, sequential, check_minutes, max_attempts)
              select ${t.id}, min_minutes, watch_percent, coverage, sequential, check_minutes, max_attempts from settings where term_id = ${src.id}`;
            await tx`insert into weeks (term_id, n, title, summary, quiz_count, quiz_minutes, quiz_from, opens_at)
              select ${t.id}, n, title, summary, quiz_count, quiz_minutes, quiz_from, null from weeks where term_id = ${src.id}`;
            await tx`insert into videos (term_id, week, position, youtube_id, title, channel, duration_sec)
              select ${t.id}, week, position, youtube_id, title, channel, duration_sec from videos where term_id = ${src.id}`;
            await tx`insert into questions (term_id, week, text, options, correct, active, created_at)
              select ${t.id}, week, text, options, correct, active, created_at from questions where term_id = ${src.id}`;
            await tx`insert into assessments (term_id, id, title, instructions, rubric, is_open, due_at)
              select ${t.id}, id, title, instructions, rubric, is_open, null from assessments where term_id = ${src.id}`;
            return t.id;
          });
          await view(nid);
          return ok({ id: nid });
        } catch (e) {
          if (isUnique(e)) throw new HttpError(409, `Sesi "${n}" sudah wujud.`);
          throw e;
        }
      }
      case 'activate': {
        const t = await get(id);
        if (t.is_active) return ok();
        await sql.begin(async tx => {
          await tx`update terms set is_active = false, locked = true where is_active`;
          await tx`update terms set is_active = true, locked = false where id = ${id}`;
        });
        await view(id);
        return ok();
      }
      case 'lock': {
        const t = await get(id);
        if (t.is_active && b.locked) throw new HttpError(400, 'Sesi aktif tidak boleh dikunci. Jadikan sesi lain aktif dahulu.');
        await sql`update terms set locked = ${!!b.locked} where id = ${id}`;
        return ok();
      }
      case 'rename': {
        const n = name(b.name);
        await get(id);
        try { await sql`update terms set name = ${n} where id = ${id}`; }
        catch (e) { if (isUnique(e)) throw new HttpError(409, `Sesi "${n}" sudah wujud.`); throw e; }
        return ok();
      }
      case 'delete': {
        const t = await get(id);
        if (t.is_active) throw new HttpError(400, 'Sesi aktif tidak boleh dipadam.');
        const [c] = await sql<{ n: number }[]>`select count(*)::int as n from students where term_id = ${id}`;
        if (c.n > 0) throw new HttpError(400, `${t.name} ada ${c.n} pelajar. Hanya sesi tanpa pelajar boleh dipadam.`);
        await sql`delete from terms where id = ${id}`;
        return ok();
      }
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
