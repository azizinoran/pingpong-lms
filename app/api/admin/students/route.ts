import { randomInt } from 'crypto';
import { db, must } from '@/lib/db';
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
    const sb = db();
    switch (b.action) {
      case 'import': {
        const rows = (b.rows || []).map(r => ({
          nama: String(r.nama ?? '').trim().slice(0, 100),
          matrik: normMatrik(r.matrik).slice(0, 30),
          kumpulan: String(r.kumpulan ?? '').trim().slice(0, 40)
        })).filter(r => r.nama && r.matrik);
        if (!rows.length) throw new HttpError(400, 'Tiada baris sah. Format: Nama, Matrik, Kumpulan');
        if (rows.length > 500) throw new HttpError(400, 'Maksimum 500 pelajar setiap import.');
        const existing = must(await sb.from('students').select('matrik').in('matrik', rows.map(r => r.matrik))) as { matrik: string }[];
        const have = new Set(existing.map(e => e.matrik));
        const seen = new Set<string>();
        const fresh = rows.filter(r => !have.has(r.matrik) && !seen.has(r.matrik) && seen.add(r.matrik)).map(r => ({ ...r, pin: newPin() }));
        if (fresh.length) must(await sb.from('students').insert(fresh));
        for (const r of rows.filter(r => have.has(r.matrik))) {
          await sb.from('students').update({ nama: r.nama, kumpulan: r.kumpulan }).eq('matrik', r.matrik);
        }
        return ok({ created: fresh.length, updated: rows.filter(r => have.has(r.matrik)).length });
      }
      case 'resetPin': {
        const pin = newPin();
        must(await sb.from('students').update({ pin, failed_attempts: 0, locked_until: null }).eq('id', b.id!));
        return ok({ pin });
      }
      case 'resetAllPins': {
        const all = must(await sb.from('students').select('id')) as { id: string }[];
        for (const s of all) await sb.from('students').update({ pin: newPin(), failed_attempts: 0, locked_until: null }).eq('id', s.id);
        return ok({ count: all.length });
      }
      case 'update': {
        must(await sb.from('students').update({
          nama: String(b.nama ?? '').trim().slice(0, 100), kumpulan: String(b.kumpulan ?? '').trim().slice(0, 40)
        }).eq('id', b.id!));
        return ok();
      }
      case 'resetQuiz': {
        const w = Number(b.week);
        if (!(w >= 1 && w <= 14)) throw new HttpError(400, 'Minggu tidak sah');
        await sb.from('quiz_attempts').delete().eq('student_id', b.id!).eq('week', w);
        await sb.from('quiz_sessions').delete().eq('student_id', b.id!).eq('week', w);
        return ok();
      }
      case 'delete': {
        must(await sb.from('students').delete().eq('id', b.id!));
        return ok();
      }
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
