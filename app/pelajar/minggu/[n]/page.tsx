import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSession } from '@/lib/session';
import { getSettings, getStudentState, getVideos, getWeeks, unlocked } from '@/lib/data';
import WeekPlayer from './WeekPlayer';
import { studentTerm } from '@/lib/term';

export const dynamic = 'force-dynamic';

export default async function WeekPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const s = (await getSession())!;
  if (s.role !== 'student') return null;
  const t = await studentTerm(s.sid);
  if (!t?.is_active) return null;
  const [weeks, settings, state] = await Promise.all([getWeeks(t.id), getSettings(t.id), getStudentState(s.sid)]);
  const w = weeks.find(x => x.n === n);
  if (!w) notFound();
  const u = unlocked(w, state.attempts, settings);
  if (!u.ok) return (<><Link className="back" href="/pelajar">← Semua minggu</Link><p>Minggu {n} belum dibuka: {u.why}.</p></>);
  const videos = await getVideos(t.id, n);
  const p = state.progress[n];
  return (
    <>
      <Link className="back" href="/pelajar">← Semua minggu</Link>
      <div className="wkhead">
        <span className="chip">Minggu {n}</span>
        <h1>{w.title}</h1>
        <p className="muted" style={{ margin: '6px 0 0' }}>{w.summary}</p>
      </div>
      <WeekPlayer
        week={n} sid={s.sid} quizMinutes={w.quiz_minutes} quizCount={w.quiz_count}
        videos={videos.map(v => ({ id: v.youtube_id, t: v.title, ch: v.channel, d: v.duration_sec }))}
        initial={{ s: p?.seconds || 0, v: p?.videos || {} }}
        settings={settings} attempt={state.attempts[n] || null}
      />
    </>
  );
}
