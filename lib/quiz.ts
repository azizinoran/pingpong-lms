import 'server-only';
import { randomInt } from 'crypto';
import { db, isUnique } from './db';
import { HttpError } from './session';
import { getSettings, getStudentState, getVideos, getWeeks, Question, unlocked } from './data';
import { requirement } from './coverage';

type Item = { id: string; p: number[] };
type Sess = { started_at: string; items: Item[] };
const GRACE_MS = 2 * 60 * 1000;

function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

async function loadQuestions(ids: string[]) {
  if (!ids.length) return new Map<string, Question>();
  const rows = await db()<Question[]>`select id, week, text, options, correct, active from questions where id in ${db()(ids)}`;
  return new Map(rows.map(q => [q.id, q]));
}

function render(items: Item[], map: Map<string, Question>) {
  return items.filter(it => map.has(it.id)).map(it => {
    const q = map.get(it.id)!;
    return { q: q.text, o: it.p.map(k => q.options[k]) };
  });
}

async function getSession(sid: string, week: number) {
  const [s] = await db()<Sess[]>`select started_at, items from quiz_sessions where student_id = ${sid} and week = ${week}`;
  return s || null;
}

async function record(sid: string, week: number, items: Item[], answers: unknown[], startedAt: number, maxAttempts: number) {
  const sql = db();
  const map = await loadQuestions(items.map(i => i.id));
  const valid = items.filter(it => map.has(it.id));
  let score = 0;
  const review = valid.map((it, j) => {
    const q = map.get(it.id)!;
    const a = Number.isInteger(answers[j]) ? Number(answers[j]) : -1;
    const c = it.p.indexOf(q.correct);
    if (a === c) score++;
    return { q: q.text, o: it.p.map(k => q.options[k]), a, c };
  });
  const total = valid.length || 1;
  const pct = Math.round((score / total) * 100);
  const dur = Math.round((Date.now() - startedAt) / 1000);
  try {
    await sql`insert into quiz_attempts (student_id, week, score, total, pct, answers, duration_sec, attempt_no)
      values (${sid}, ${week}, ${score}, ${total}, ${pct}, ${sql.json(answers.slice(0, total) as never)}, ${dur},
        (select coalesce(max(attempt_no), 0) + 1 from quiz_attempts where student_id = ${sid} and week = ${week}))`;
  } catch (e) {
    if (isUnique(e)) throw new HttpError(409, 'Jawapan ini sudah dihantar.');
    throw e;
  }
  await sql`delete from quiz_sessions where student_id = ${sid} and week = ${week}`;
  const [agg] = await sql<{ tries: number; best: number }[]>`select count(*)::int as tries, max(pct)::int as best
    from quiz_attempts where student_id = ${sid} and week = ${week}`;
  return { score, total, pct, review, tries: agg.tries, best: agg.best, maxAttempts };
}

type StartResult = { started: number; minutes: number; questions: { q: string; o: string[] }[]; now: number; attemptNo: number; maxAttempts: number };
export async function startQuiz(sid: string, week: number, tid: number): Promise<StartResult> {
  const sql = db();
  const [weeks, settings, state] = await Promise.all([getWeeks(tid), getSettings(tid), getStudentState(sid)]);
  const w = weeks.find(x => x.n === week);
  if (!w) throw new HttpError(404, 'Minggu tidak wujud');
  const prev = state.attempts[week];
  if (prev && prev.tries >= settings.max_attempts) throw new HttpError(409, `Anda telah menggunakan semua ${settings.max_attempts} cubaan kuiz minggu ini.`);
  const u = unlocked(w, state.attempts, settings);
  if (!u.ok) throw new HttpError(403, u.why);
  const req = requirement(state.progress[week], await getVideos(tid, week), settings);
  if (!req.ok) throw new HttpError(403, 'Syarat tontonan belum dipenuhi.');

  const existing = await getSession(sid, week);
  if (existing) {
    const started = new Date(existing.started_at).getTime();
    if (Date.now() > started + w.quiz_minutes * 60000 + GRACE_MS) {
      await record(sid, week, existing.items, [], started, settings.max_attempts);
      throw new HttpError(410, 'Masa kuiz telah tamat dan jawapan direkod. Hubungi pensyarah jika perlu diulang.');
    }
    const map = await loadQuestions(existing.items.map(i => i.id));
    return { started, minutes: w.quiz_minutes, questions: render(existing.items, map), now: Date.now(), attemptNo: (prev?.tries || 0) + 1, maxAttempts: settings.max_attempts };
  }

  const pool = await sql<Question[]>`select id, week, text, options, correct, active from questions
    where term_id = ${tid} and week in ${sql(w.quiz_from)} and active = true`;
  if (!pool.length) throw new HttpError(500, 'Tiada soalan aktif untuk kuiz ini. Hubungi pensyarah.');
  const items: Item[] = shuffle([...pool]).slice(0, w.quiz_count)
    .map(q => ({ id: q.id, p: shuffle(q.options.map((_, i) => i)) }));
  const t = Date.now();
  const ins = await sql`insert into quiz_sessions (student_id, week, items, started_at)
    values (${sid}, ${week}, ${sql.json(items as never)}, ${new Date(t).toISOString()})
    on conflict (student_id, week) do nothing returning week`;
  if (!ins.length) return startQuiz(sid, week, tid); // sesi dicipta serentak di tab lain
  const map = new Map(pool.map(q => [q.id, q]));
  return { started: t, minutes: w.quiz_minutes, questions: render(items, map), now: Date.now(), attemptNo: (prev?.tries || 0) + 1, maxAttempts: settings.max_attempts };
}

export async function submitQuiz(sid: string, week: number, answers: unknown[], tid: number) {
  const sess = await getSession(sid, week);
  if (!sess) throw new HttpError(404, 'Sesi kuiz tidak ditemui atau jawapan sudah dihantar. Sila buka semula halaman minggu ini.');
  const [w, settings] = await Promise.all([getWeeks(tid).then(ws => ws.find(x => x.n === week)!), getSettings(tid)]);
  const started = new Date(sess.started_at).getTime();
  const late = Date.now() > started + w.quiz_minutes * 60000 + GRACE_MS;
  return record(sid, week, sess.items, late ? [] : (Array.isArray(answers) ? answers : []), started, settings.max_attempts);
}
