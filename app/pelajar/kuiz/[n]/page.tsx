import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSession } from '@/lib/session';
import { getStudentState, getWeeks } from '@/lib/data';
import QuizClient from './QuizClient';

export const dynamic = 'force-dynamic';

export default async function QuizPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const s = (await getSession())!;
  if (s.role !== 'student') return null;
  const [weeks, state] = await Promise.all([getWeeks(), getStudentState(s.sid)]);
  const w = weeks.find(x => x.n === n);
  if (!w) notFound();
  const a = state.attempts[n];
  if (a) {
    return (
      <div className="score">
        <div style={{ opacity: .85 }}>Kuiz Minggu {n} sudah dijawab</div>
        <div className="num">{a.score}/{a.total}</div>
        <div style={{ fontSize: 20 }}>{a.pct}%</div>
        <Link className="btn" style={{ marginTop: 16 }} href="/pelajar">Ke senarai minggu</Link>
      </div>
    );
  }
  return <QuizClient week={n} sid={s.sid} title={w.title} />;
}
