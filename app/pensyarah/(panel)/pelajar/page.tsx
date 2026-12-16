import { getAllData } from '@/lib/data';
import StudentsAdmin from './StudentsAdmin';
import { adminTerm } from '@/lib/term';

export const dynamic = 'force-dynamic';

export default async function StudentsPage() {
  const d = await getAllData((await adminTerm()).id);
  return <StudentsAdmin
    weeks={d.weeks.map(w => w.n)}
    students={d.students.map(s => ({ id: s.id, nama: s.nama, sex: s.sex, matrik: s.matrik, kumpulan: s.kumpulan, registered: s.registered, last: s.last_login, locked: !!(s.locked_until && new Date(s.locked_until).getTime() > Date.now()) }))}
    progress={d.progress.map(p => [p.student_id, p.week, p.seconds] as [string, number, number])}
    attempts={d.attempts.map(a => [a.student_id, a.week, a.pct, a.score, a.total, a.tries] as [string, number, number, number, number, number])}
  />;
}
