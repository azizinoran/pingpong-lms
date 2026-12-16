import 'server-only';
import { db } from './db';
import { Settings, VideosState } from './coverage';

export type Week = {
  n: number; title: string; summary: string; quiz_count: number; quiz_minutes: number;
  quiz_from: number[]; opens_at: string | null;
};
export type Video = { id: string; week: number; position: number; youtube_id: string; title: string; channel: string; duration_sec: number };
export type Question = { id: string; week: number; text: string; options: string[]; correct: number; active: boolean };
export type Student = { id: string; matrik: string; nama: string; kumpulan: string; sex: 'L' | 'P' | null; registered: boolean; last_login: string | null; created_at: string; locked_until: string | null };
export type ProgressRow = { student_id: string; week: number; seconds: number; videos: VideosState; updated_at: string };
/** Cubaan terbaik (markah tertinggi) bagi setiap pelajar-minggu, dengan bilangan cubaan. */
export type Attempt = { student_id: string; week: number; score: number; total: number; pct: number; submitted_at: string; duration_sec: number; tries: number };

export async function getSettings(tid: number): Promise<Settings> {
  const [s] = await db()<Settings[]>`select watch_percent, coverage, sequential, check_minutes, max_attempts from settings where term_id = ${tid}`;
  return s ? { ...s, coverage: Number(s.coverage) } : { watch_percent: 90, coverage: 0.8, sequential: true, check_minutes: 15, max_attempts: 2 };
}

export async function getWeeks(tid: number): Promise<Week[]> {
  return db()<Week[]>`select n, title, summary, quiz_count, quiz_minutes, quiz_from, opens_at from weeks where term_id = ${tid} order by n`;
}

export async function getVideos(tid: number, week?: number): Promise<Video[]> {
  const sql = db();
  return week
    ? sql<Video[]>`select * from videos where term_id = ${tid} and week = ${week} order by position`
    : sql<Video[]>`select * from videos where term_id = ${tid} order by week, position`;
}

export async function getQuestions(tid: number, week: number): Promise<Question[]> {
  return db()<Question[]>`select id, week, text, options, correct, active from questions where term_id = ${tid} and week = ${week} order by created_at`;
}

export async function getStudentState(sid: string) {
  const sql = db();
  const [p, a] = await Promise.all([
    sql<ProgressRow[]>`select * from progress where student_id = ${sid}`,
    sql<Attempt[]>`select distinct on (student_id, week) student_id, week, score, total, pct, submitted_at, duration_sec,
      (count(*) over (partition by student_id, week))::int as tries
      from quiz_attempts where student_id = ${sid}
      order by student_id, week, pct desc, submitted_at`
  ]);
  const progress: Record<number, ProgressRow> = {};
  p.forEach(r => { progress[r.week] = r; });
  const attempts: Record<number, Attempt> = {};
  a.forEach(r => { attempts[r.week] = r; });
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

export async function getAllData(tid: number) {
  const sql = db();
  const [students, progress, attempts, weeks] = await Promise.all([
    sql<Student[]>`select id, matrik, nama, kumpulan, to_jsonb(students.*)->>'sex' as sex, (password_hash is not null) as registered, last_login, created_at, locked_until from students where term_id = ${tid} order by kumpulan, nama`,
    sql<Pick<ProgressRow, 'student_id' | 'week' | 'seconds'>[]>`select student_id, week, seconds from progress
      where student_id in (select id from students where term_id = ${tid})`,
    sql<Attempt[]>`select distinct on (student_id, week) student_id, week, score, total, pct, submitted_at, duration_sec,
      (count(*) over (partition by student_id, week))::int as tries
      from quiz_attempts where student_id in (select id from students where term_id = ${tid})
      order by student_id, week, pct desc, submitted_at`,
    getWeeks(tid)
  ]);
  return { students: [...students], progress: [...progress], attempts: [...attempts], weeks };
}
