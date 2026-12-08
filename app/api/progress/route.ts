import { db, must } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError, requireStudent } from '@/lib/session';
import { mergeVideos, VideosState } from '@/lib/coverage';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireStudent();
    const b = await body<{ week?: number; seconds?: number; videos?: VideosState }>(req);
    const week = Number(b.week);
    if (!(week >= 1 && week <= 14)) throw new HttpError(400, 'Minggu tidak sah');
    const cur = must(await db().from('progress').select('seconds,videos,updated_at').eq('student_id', s.sid).eq('week', week).maybeSingle()) as
      { seconds: number; videos: VideosState; updated_at: string } | null;
    const prev = cur?.seconds || 0;
    // Had kenaikan: tidak lebih daripada masa sebenar yang berlalu sejak simpanan terakhir (+ kelonggaran)
    const elapsed = cur ? (Date.now() - new Date(cur.updated_at).getTime()) / 1000 : 120;
    const incoming = Math.max(0, Math.floor(Number(b.seconds) || 0));
    const seconds = Math.max(prev, Math.min(incoming, prev + Math.ceil(elapsed) + 90));
    const videos = mergeVideos(cur?.videos || {}, b.videos || {});
    const row = { student_id: s.sid, week, seconds, videos, updated_at: new Date().toISOString() };
    must(await db().from('progress').upsert(row, { onConflict: 'student_id,week' }));
    return ok({ seconds });
  });
}
