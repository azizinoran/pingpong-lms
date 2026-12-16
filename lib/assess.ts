import 'server-only';
import { db } from './db';
import type { AssessmentId, Rubric } from './rubric';
import { ASSESSMENTS } from './rubric';

export type Assessment = { id: AssessmentId; title: string; instructions: string; rubric: Rubric; is_open: boolean; due_at: string | null };
export type Submission = {
  id: string; assessment_id: AssessmentId; student_id: string; video_url: string; note: string; submitted_at: string;
  scores: Record<string, number> | null; total: number | null; max_total: number | null; comment: string; graded_at: string | null;
};

export const isAssessment = (x: string): x is AssessmentId => (ASSESSMENTS as readonly string[]).includes(x);

export async function getAssessment(id: AssessmentId) {
  const [a] = await db()<Assessment[]>`select id, title, instructions, rubric, is_open, due_at from assessments where id = ${id}`;
  return a || null;
}

export async function getSubmission(id: AssessmentId, sid: string) {
  const [s] = await db()<Submission[]>`select * from submissions where assessment_id = ${id} and student_id = ${sid}`;
  return s || null;
}

export async function getSubmissions(id: AssessmentId) {
  return [...await db()<Submission[]>`select * from submissions where assessment_id = ${id}`];
}

/** Markah penilaian video untuk tab Markah. */
export async function getAssessmentTotals() {
  return [...await db()<{ assessment_id: AssessmentId; student_id: string; total: number | null; max_total: number | null }[]>`
    select assessment_id, student_id, total, max_total from submissions`];
}
