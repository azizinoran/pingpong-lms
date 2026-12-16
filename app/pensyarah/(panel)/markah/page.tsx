import { db } from '@/lib/db';
import { getAllData } from '@/lib/data';
import { getAssessmentTotals } from '@/lib/assess';
import Gradebook from './Gradebook';
import { adminTerm } from '@/lib/term';

export const dynamic = 'force-dynamic';

export default async function MarksPage() {
  const T = (await adminTerm()).id;
  const [d, vt, raw] = await Promise.all([
    getAllData(T),
    getAssessmentTotals(T),
    db()<{ student_id: string; week: number; attempt_no: number; score: number; total: number; pct: number; submitted_at: string; duration_sec: number }[]>`
      select student_id, week, attempt_no, score, total, pct, submitted_at, duration_sec from quiz_attempts
      where student_id in (select id from students where term_id = ${T}) order by week, attempt_no`
  ]);
  return (
    <Gradebook
      weeks={d.weeks.map(w => ({ n: w.n, t: w.title }))}
      students={d.students.map(s => ({ id: s.id, nama: s.nama, matrik: s.matrik, kumpulan: s.kumpulan }))}
      video={vt.filter(v => v.total !== null).map(v => [v.assessment_id, v.student_id, v.total!, v.max_total!] as [string, string, number, number])}
      tries={raw.map(a => [a.student_id, a.week, a.attempt_no, a.score, a.total, a.pct, a.submitted_at, a.duration_sec] as [string, number, number, number, number, number, string, number])}
    />
  );
}
