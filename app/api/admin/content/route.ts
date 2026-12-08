import { db, must } from '@/lib/db';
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
    const sb = db();
    switch (b.action) {
      case 'saveSettings': {
        const row = {
          id: 1,
          min_minutes: Math.max(1, Math.min(600, Number(b.min_minutes) || 60)),
          coverage: Math.max(0, Math.min(1, Number(b.coverage) || 0)),
          sequential: !!b.sequential,
          check_minutes: Math.max(1, Math.min(120, Number(b.check_minutes) || 15))
        };
        must(await sb.from('settings').upsert(row));
        return ok();
      }
      case 'saveWeek': {
        const from = String(b.quiz_from ?? '').split(/[,\s]+/).map(Number).filter(n => n >= 1 && n <= 14);
        must(await sb.from('weeks').update({
          title: str(b.title, 120) || 'Minggu ' + b.n, summary: str(b.summary, 500),
          quiz_count: Math.max(1, Math.min(100, Number(b.quiz_count) || 10)),
          quiz_minutes: Math.max(1, Math.min(180, Number(b.quiz_minutes) || 10)),
          quiz_from: from.length ? from : [wk(b.n)],
          opens_at: b.opens_at ? str(b.opens_at, 10) : null
        }).eq('n', wk(b.n)));
        return ok();
      }
      case 'saveVideo': {
        const id = youtubeId(str(b.youtube, 200));
        if (!id) throw new HttpError(400, 'Pautan atau ID YouTube tidak sah.');
        const row = { youtube_id: id, title: str(b.title, 200) || id, channel: str(b.channel, 120), duration_sec: Math.max(0, Math.round(Number(b.duration_sec) || 0)) };
        if (b.id) must(await sb.from('videos').update(row).eq('id', b.id));
        else {
          const w = wk(b.week);
          const last = must(await sb.from('videos').select('position').eq('week', w).order('position', { ascending: false }).limit(1)) as { position: number }[];
          must(await sb.from('videos').insert({ ...row, week: w, position: (last[0]?.position ?? -1) + 1 }));
        }
        return ok();
      }
      case 'deleteVideo':
        must(await sb.from('videos').delete().eq('id', b.id));
        return ok();
      case 'moveVideo': {
        const w = wk(b.week);
        const list = must(await sb.from('videos').select('id,position').eq('week', w).order('position')) as { id: string; position: number }[];
        const i = list.findIndex(v => v.id === b.id), j = i + (b.dir === 'up' ? -1 : 1);
        if (i < 0 || j < 0 || j >= list.length) return ok();
        [list[i], list[j]] = [list[j], list[i]];
        for (let k = 0; k < list.length; k++) if (list[k].position !== k) await sb.from('videos').update({ position: k }).eq('id', list[k].id);
        return ok();
      }
      case 'saveQuestion': {
        const options = (Array.isArray(b.options) ? b.options : []).map((o: unknown) => str(o, 300)).filter(Boolean);
        const correct = Number(b.correct);
        if (!str(b.text, 1000)) throw new HttpError(400, 'Soalan kosong.');
        if (options.length < 2) throw new HttpError(400, 'Sekurang-kurangnya 2 pilihan jawapan.');
        if (!(correct >= 0 && correct < options.length)) throw new HttpError(400, 'Pilih jawapan yang betul.');
        const row = { text: str(b.text, 1000), options, correct, active: b.active !== false };
        if (b.id) must(await sb.from('questions').update(row).eq('id', b.id));
        else must(await sb.from('questions').insert({ ...row, week: wk(b.week) }));
        return ok();
      }
      case 'deleteQuestion':
        must(await sb.from('questions').delete().eq('id', b.id));
        return ok();
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
