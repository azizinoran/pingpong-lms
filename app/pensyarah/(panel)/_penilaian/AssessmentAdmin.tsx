import { db } from '@/lib/db';
import { getAssessment, getSubmissions } from '@/lib/assess';
import type { AssessmentId } from '@/lib/rubric';
import Grader from './Grader';
import { adminTerm } from '@/lib/term';

export default async function AssessmentAdmin({ id, sp }: { id: AssessmentId; sp: Promise<{ s?: string; tab?: string }> }) {
  const { s, tab } = await sp;
  const T = (await adminTerm()).id;
  const [a, subs, students] = await Promise.all([
    getAssessment(T, id), getSubmissions(T, id),
    db()<{ id: string; nama: string; matrik: string; kumpulan: string }[]>`select id, nama, matrik, kumpulan from students where term_id = ${T} order by kumpulan, nama`
  ]);
  if (!a) return <div className="card" style={{marginTop:24}}><h2>Belum sedia</h2><p>Jadual penilaian belum wujud. Jalankan db/migrate-04-tunjuk-cara-mini-projek.sql sekali dalam Neon SQL Editor, kemudian muat semula halaman ini.</p></div>;
  return <Grader a={a} subs={subs} students={[...students]} initial={s || ''} tab={tab === 'tetapan' ? 'tetapan' : 'nilai'} />;
}
