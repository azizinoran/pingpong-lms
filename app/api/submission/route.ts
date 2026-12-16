import { db } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError } from '@/lib/session';
import { requireActiveStudent } from '@/lib/term';
import { getAssessment, getSubmission, isAssessment } from '@/lib/assess';
import { parseVideo } from '@/lib/rubric';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireActiveStudent();
    const b = await body<{ assessment?: string; url?: string; note?: string }>(req);
    const id = String(b.assessment || '');
    if (!isAssessment(id)) throw new HttpError(400, 'Penilaian tidak sah');
    const a = await getAssessment(s.tid, id);
    if (!a) throw new HttpError(404, 'Penilaian tidak ditemui');
    if (!a.is_open) throw new HttpError(403, `${a.title} belum dibuka atau sudah ditutup oleh pensyarah.`);
    const url = String(b.url || '').trim().slice(0, 500);
    const v = parseVideo(url);
    if (!v) throw new HttpError(400, 'Pautan tidak sah. Salin pautan penuh yang bermula dengan https://');
    const prev = await getSubmission(id, s.sid);
    if (prev?.graded_at) throw new HttpError(409, 'Tugasan ini sudah dinilai. Hubungi pensyarah jika perlu hantar semula.');
    const note = String(b.note || '').trim().slice(0, 500);
    await db()`insert into submissions (assessment_id, student_id, video_url, note, submitted_at)
      values (${id}, ${s.sid}, ${url}, ${note}, now())
      on conflict (assessment_id, student_id) do update set video_url = excluded.video_url, note = excluded.note, submitted_at = now()
      where submissions.graded_at is null`;
    return ok();
  });
}
