import { db } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError } from '@/lib/session';
import { requireActiveStudent } from '@/lib/term';
import { mergeVideos, VideosState } from '@/lib/coverage';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireActiveStudent();
    const sql = db();
    const b = await body<{ week?: number; seconds?: number; videos?: VideosState }>(req);
    const week = Number(b.week);
    if (!(week >= 1 && week <= 14)) throw new HttpError(400, 'Minggu tidak sah');
    const [cur] = await sql<{ seconds: number; videos: VideosState; updated_at: string }[]>`
      select seconds, videos, updated_at from progress where student_id = ${s.sid} and week = ${week}`;
    const prev = cur?.seconds || 0;
    // Had kenaikan: tidak lebih daripada masa sebenar sejak simpanan terakhir (+ kelonggaran)
    const elapsed = cur ? (Date.now() - new Date(cur.updated_at).getTime()) / 1000 : 120;
    const incoming = Math.max(0, Math.floor(Number(b.seconds) || 0));
    const seconds = Math.max(prev, Math.min(incoming, prev + Math.ceil(elapsed) + 90));
    const videos = mergeVideos(cur?.videos || {}, b.videos || {});
    await sql`insert into progress (student_id, week, seconds, videos, updated_at)
      values (${s.sid}, ${week}, ${seconds}, ${sql.json(videos as never)}, now())
      on conflict (student_id, week) do update set seconds = excluded.seconds, videos = excluded.videos, updated_at = now()`;
    return ok({ seconds });
  });
}
