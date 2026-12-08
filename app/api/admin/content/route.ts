import { db } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError, requireAdmin } from '@/lib/session';

type B = Record<string, any>;
const wk = (x: unknown) => { const n = Number(x); if (!(n >= 1 && n <= 14)) throw new HttpError(400, 'Minggu tidak sah'); return n; };
const str = (x: unknown, max: number) => String(x ?? '').trim().slice(0, max);

function youtubeId(input: string) {
  const s = input.trim();
  const m = s.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  if (m) return m[1];
  if (/^[\w-]{11}$/.test(s)) return s;
  return null;
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const b = await body<B>(req);
    const sql = db();
    switch (b.action) {
      case 'saveSettings': {
        const pctW = Math.max(10, Math.min(100, Math.round(Number(b.watch_percent) || 90)));
        const cov = Math.max(0, Math.min(1, Number(b.coverage) || 0));
        const chk = Math.max(1, Math.min(120, Number(b.check_minutes) || 15));
        const tries = Math.max(1, Math.min(10, Math.round(Number(b.max_attempts) || 2)));
        await sql`insert into settings (id, watch_percent, coverage, sequential, check_minutes, max_attempts) values (1, ${pctW}, ${cov}, ${!!b.sequential}, ${chk}, ${tries})
          on conflict (id) do update set watch_percent = excluded.watch_percent, coverage = excluded.coverage, sequential = excluded.sequential,
            check_minutes = excluded.check_minutes, max_attempts = excluded.max_attempts`;
        return ok();
      }
      case 'saveWeek': {
        const n = wk(b.n);
        const from = String(b.quiz_from ?? '').split(/[,\s]+/).map(Number).filter(x => x >= 1 && x <= 14);
        await sql`update weeks set title = ${str(b.title, 120) || 'Minggu ' + n}, summary = ${str(b.summary, 500)},
          quiz_count = ${Math.max(1, Math.min(100, Number(b.quiz_count) || 10))},
          quiz_minutes = ${Math.max(1, Math.min(180, Number(b.quiz_minutes) || 10))},
          quiz_from = ${'{' + (from.length ? from : [n]).join(',') + '}'}::int[],
          opens_at = ${b.opens_at ? str(b.opens_at, 10) : null}::date
          where n = ${n}`;
        return ok();
      }
      case 'saveVideo': {
        const id = youtubeId(str(b.youtube, 200));
        if (!id) throw new HttpError(400, 'Pautan atau ID YouTube tidak sah.');
        const title = str(b.title, 200) || id, channel = str(b.channel, 120), dur = Math.max(0, Math.round(Number(b.duration_sec) || 0));
        if (b.id) await sql`update videos set youtube_id = ${id}, title = ${title}, channel = ${channel}, duration_sec = ${dur} where id = ${String(b.id)}`;
        else {
          const w = wk(b.week);
          await sql`insert into videos (week, position, youtube_id, title, channel, duration_sec)
            values (${w}, (select coalesce(max(position), -1) + 1 from videos where week = ${w}), ${id}, ${title}, ${channel}, ${dur})`;
        }
        return ok();
      }
      case 'deleteVideo':
        await sql`delete from videos where id = ${String(b.id)}`;
        return ok();
      case 'moveVideo': {
        const w = wk(b.week);
        const list = [...await sql<{ id: string; position: number }[]>`select id, position from videos where week = ${w} order by position`];
        const i = list.findIndex(v => v.id === b.id), j = i + (b.dir === 'up' ? -1 : 1);
        if (i < 0 || j < 0 || j >= list.length) return ok();
        [list[i], list[j]] = [list[j], list[i]];
        await sql.begin(async tx => {
          for (let k = 0; k < list.length; k++) if (list[k].position !== k) await tx`update videos set position = ${k} where id = ${list[k].id}`;
        });
        return ok();
      }
      case 'saveQuestion': {
        const options: string[] = (Array.isArray(b.options) ? b.options : []).map((o: unknown) => str(o, 300)).filter(Boolean);
        const correct = Number(b.correct), text = str(b.text, 1000);
        if (!text) throw new HttpError(400, 'Soalan kosong.');
        if (options.length < 2) throw new HttpError(400, 'Sekurang-kurangnya 2 pilihan jawapan.');
        if (!(correct >= 0 && correct < options.length)) throw new HttpError(400, 'Pilih jawapan yang betul.');
        const active = b.active !== false;
        if (b.id) await sql`update questions set text = ${text}, options = ${options}::text[], correct = ${correct}, active = ${active} where id = ${String(b.id)}`;
        else await sql`insert into questions (week, text, options, correct, active) values (${wk(b.week)}, ${text}, ${options}::text[], ${correct}, ${active})`;
        return ok();
      }
      case 'deleteQuestion':
        await sql`delete from questions where id = ${String(b.id)}`;
        return ok();
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
