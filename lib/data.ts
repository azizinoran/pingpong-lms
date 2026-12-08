import 'server-only';
import { db, must } from './db';
import { Settings, VideosState } from './coverage';

export type Week = {
  n: number; title: string; summary: string; quiz_count: number; quiz_minutes: number;
  quiz_from: number[]; opens_at: string | null;
};
export type Video = { id: string; week: number; position: number; youtube_id: string; title: string; channel: string; duration_sec: number };
export type Question = { id: string; week: number; text: string; options: string[]; correct: number; active: boolean };
export type Student = { id: string; matrik: string; nama: string; kumpulan: string; pin: string; last_login: string | null; created_at: string; locked_until: string | null };
export type ProgressRow = { student_id: string; week: number; seconds: number; videos: VideosState; updated_at: string };
export type Attempt = { student_id: string; week: number; score: number; total: number; pct: number; submitted_at: string; duration_sec: number };

export async function getSettings(): Promise<Settings> {
  const s = must(await db().from('settings').select('*').eq('id', 1).maybeSingle()) as Settings | null;
  return s ? { ...s, coverage: Number(s.coverage) } : { min_minutes: 60, coverage: 0.8, sequential: true, check_minutes: 15 };
}

export async function getWeeks(): Promise<Week[]> {
  return must(await db().from('weeks').select('*').order('n')) as Week[];
}

export async function getVideos(week?: number): Promise<Video[]> {
  let q = db().from('videos').select('*').order('week').order('position');
  if (week) q = q.eq('week', week);
  return must(await q) as Video[];
}

export async function getStudentState(sid: string) {
  const [p, a] = await Promise.all([
    db().from('progress').select('*').eq('student_id', sid),
    db().from('quiz_attempts').select('student_id,week,score,total,pct,submitted_at,duration_sec').eq('student_id', sid)
  ]);
  const progress: Record<number, ProgressRow> = {};
  (must(p) as ProgressRow[]).forEach(r => { progress[r.week] = r; });
  const attempts: Record<number, Attempt> = {};
  (must(a) as Attempt[]).forEach(r => { attempts[r.week] = r; });
  return { progress, attempts };
}

/** Tarikh hari ini di Malaysia (YYYY-MM-DD). */
export function todayMY() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
}

export function unlocked(w: Week, attempts: Record<number, Attempt>, s: Settings) {
  if (w.opens_at && todayMY() < w.opens_at) {
    const d = new Date(w.opens_at + 'T00:00:00');
    return { ok: false, why: 'Dibuka ' + d.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' }) };
  }
  if (s.sequential && w.n > 1 && !attempts[w.n - 1]) return { ok: false, why: `Siapkan kuiz minggu ${w.n - 1}` };
  return { ok: true, why: '' };
}

export async function getAllData() {
  const [students, progress, attempts, weeks, videos] = await Promise.all([
    db().from('students').select('id,matrik,nama,kumpulan,pin,last_login,created_at,locked_until').order('kumpulan').order('nama'),
    db().from('progress').select('student_id,week,seconds'),
    db().from('quiz_attempts').select('student_id,week,score,total,pct,submitted_at,duration_sec'),
    getWeeks(),
    db().from('videos').select('week')
  ]);
  return {
    students: must(students) as Student[],
    progress: must(progress) as Pick<ProgressRow, 'student_id' | 'week' | 'seconds'>[],
    attempts: must(attempts) as Attempt[],
    weeks,
    videoCount: (must(videos) as { week: number }[]).reduce<Record<number, number>>((m, v) => { m[v.week] = (m[v.week] || 0) + 1; return m; }, {})
  };
}
