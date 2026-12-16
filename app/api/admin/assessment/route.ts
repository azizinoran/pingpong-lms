import { db } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError } from '@/lib/session';
import { requireAdminWrite } from '@/lib/term';
import { getAssessment, isAssessment } from '@/lib/assess';
import { Criterion, LEVELS, rubricMax, validScores } from '@/lib/rubric';

type B = { action?: string; assessment?: string; student_id?: string; scores?: Record<string, unknown>; comment?: string;
  instructions?: string; is_open?: boolean; due_at?: string; criteria?: Partial<Criterion>[]; cls?: string };
const str = (x: unknown, n: number) => String(x ?? '').trim().slice(0, n);
const uuid = (x: unknown) => { const s = String(x || ''); if (!/^[0-9a-f-]{36}$/i.test(s)) throw new HttpError(400, 'Pelajar tidak sah'); return s; };

export async function POST(req: Request) {
  return handle(async () => {
    const T = (await requireAdminWrite()).id;
    const b = await body<B>(req);
    const id = String(b.assessment || '');
    if (!isAssessment(id)) throw new HttpError(400, 'Penilaian tidak sah');
    const a = await getAssessment(T, id);
    if (!a) throw new HttpError(404, 'Penilaian tidak ditemui');
    const sql = db();
    const mine = sql`(select id from students where term_id = ${T})`;
    switch (b.action) {
      case 'grade': {
        const sid = uuid(b.student_id);
        const scores = validScores(a.rubric, b.scores || {});
        if (!scores) throw new HttpError(400, 'Sila pilih markah bagi setiap kriteria.');
        const total = Object.values(scores).reduce((t, v) => t + v, 0);
        const r = await sql`update submissions set scores = ${sql.json(scores)}, total = ${total}, max_total = ${rubricMax(a.rubric)},
          comment = ${str(b.comment, 2000)}, graded_at = now() where assessment_id = ${id} and student_id = ${sid} and student_id in ${mine} returning id`;
        if (!r.length) throw new HttpError(404, 'Pelajar ini belum menghantar video.');
        return ok({ total });
      }
      case 'reopen': {
        const sid = uuid(b.student_id);
        await sql`update submissions set graded_at = null where assessment_id = ${id} and student_id = ${sid} and student_id in ${mine}`;
        return ok();
      }
      case 'delete': {
        const sid = uuid(b.student_id);
        await sql`delete from submissions where assessment_id = ${id} and student_id = ${sid} and student_id in ${mine}`;
        return ok();
      }
      case 'settings': {
        const crit = (Array.isArray(b.criteria) ? b.criteria : []).slice(0, 12).map((c, i) => {
          const max = Math.round(Number(c.max) || 0);
          if (!(max >= 5 && max <= 100 && max % 5 === 0)) throw new HttpError(400, `Markah penuh kriteria ${i + 1} mesti gandaan 5 (5–100).`);
          const title = str(c.title, 120);
          if (!title) throw new HttpError(400, `Kriteria ${i + 1} perlu tajuk.`);
          const levels = LEVELS.map((_, k) => str(c.levels?.[k], 400));
          const domain = str(c.domain, 80);
          return { id: String.fromCharCode(65 + i), title, desc: str(c.desc, 400), max, levels, ...(domain ? { domain } : {}) };
        });
        if (!crit.length) throw new HttpError(400, 'Rubrik perlu sekurang-kurangnya satu kriteria.');
        const rubric = { cls: str(b.cls, 40), criteria: crit };
        const due = b.due_at ? str(b.due_at, 10) : null;
        await sql`update assessments set instructions = ${str(b.instructions, 3000)}, is_open = ${!!b.is_open},
          due_at = ${due}::date, rubric = ${sql.json(rubric)} where term_id = ${T} and id = ${id}`;
        return ok();
      }
      default:
        throw new HttpError(400, 'Tindakan tidak dikenali');
    }
  });
}
