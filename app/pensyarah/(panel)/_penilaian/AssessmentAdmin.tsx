import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getAssessment, getSubmissions } from '@/lib/assess';
import type { AssessmentId } from '@/lib/rubric';
import Grader from './Grader';

export default async function AssessmentAdmin({ id, sp }: { id: AssessmentId; sp: Promise<{ s?: string; tab?: string }> }) {
  const { s, tab } = await sp;
  const [a, subs, students] = await Promise.all([
    getAssessment(id), getSubmissions(id),
    db()<{ id: string; nama: string; matrik: string; kumpulan: string }[]>`select id, nama, matrik, kumpulan from students order by kumpulan, nama`
  ]);
  if (!a) notFound();
  return <Grader a={a} subs={subs} students={[...students]} initial={s || ''} tab={tab === 'tetapan' ? 'tetapan' : 'nilai'} />;
}
