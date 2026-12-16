import { db } from '@/lib/db';
import { getAllData } from '@/lib/data';
import Gradebook from './Gradebook';

export const dynamic = 'force-dynamic';

export default async function MarksPage() {
  const [d, raw] = await Promise.all([
    getAllData(),
    db()<{ student_id: string; week: number; attempt_no: number; score: number; total: number; pct: number; submitted_at: string; duration_sec: number }[]>`
      select student_id, week, attempt_no, score, total, pct, submitted_at, duration_sec from quiz_attempts order by week, attempt_no`
  ]);
  return (
    <Gradebook
      weeks={d.weeks.map(w => ({ n: w.n, t: w.title }))}
      students={d.students.map(s => ({ id: s.id, nama: s.nama, matrik: s.matrik, kumpulan: s.kumpulan }))}
      tries={raw.map(a => [a.student_id, a.week, a.attempt_no, a.score, a.total, a.pct, a.submitted_at, a.duration_sec] as [string, number, number, number, number, number, string, number])}
    />
  );
}
