import 'server-only';
import { db } from './db';
import type { AssessmentId, Rubric } from './rubric';
import { ASSESSMENTS } from './rubric';

export type Assessment = { id: AssessmentId; title: string; instructions: string; rubric: Rubric; is_open: boolean; due_at: string | null };
export type Submission = {
  id: string; assessment_id: AssessmentId; student_id: string; video_url: string; note: string; submitted_at: string;
  scores: Record<string, number> | null; total: number | null; max_total: number | null; comment: string; graded_at: string | null;
};

/** Jadual belum wujud (migrate-04 belum dijalankan): pulangkan nilai lalai, jangan crash. */
export async function safe<T>(f: () => Promise<T>, fallback: T): Promise<T> {
  try { return await f(); }
  catch (e) { if ((e as { code?: string })?.code === '42P01') return fallback; throw e; }
}

export const isAssessment = (x: string): x is AssessmentId => (ASSESSMENTS as readonly string[]).includes(x);

export async function getAssessment(tid: number, id: AssessmentId) {
  return safe(async () => {
    const [a] = await db()<Assessment[]>`select id, title, instructions, rubric, is_open, due_at from assessments where term_id = ${tid} and id = ${id}`;
    return a || null;
  }, null);
}

export async function getSubmission(id: AssessmentId, sid: string) {
  return safe(async () => {
    const [s] = await db()<Submission[]>`select * from submissions where assessment_id = ${id} and student_id = ${sid}`;
    return s || null;
  }, null);
}

export async function getSubmissions(tid: number, id: AssessmentId) {
  return safe(async () => [...await db()<Submission[]>`select * from submissions where assessment_id = ${id}
    and student_id in (select id from students where term_id = ${tid})`], [] as Submission[]);
}

/** Markah penilaian video untuk tab Markah. */
export async function getAssessmentTotals(tid: number) {
  type T = { assessment_id: AssessmentId; student_id: string; total: number | null; max_total: number | null };
  return safe(async () => [...await db()<T[]>`select assessment_id, student_id, total, max_total from submissions
    where student_id in (select id from students where term_id = ${tid})`], [] as T[]);
}
