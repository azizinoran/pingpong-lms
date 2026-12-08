import 'server-only';
import { randomInt } from 'crypto';
import { db, must } from './db';
import { HttpError } from './session';
import { getSettings, getStudentState, getVideos, getWeeks, Question, unlocked } from './data';
import { requirement } from './coverage';

type Item = { id: string; p: number[] };
const GRACE_MS = 2 * 60 * 1000;

function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

async function loadQuestions(ids: string[]) {
  const rows = must(await db().from('questions').select('*').in('id', ids)) as Question[];
  const map = new Map(rows.map(q => [q.id, q]));
  return map;
}

function render(items: Item[], map: Map<string, Question>) {
  return items.filter(it => map.has(it.id)).map(it => {
    const q = map.get(it.id)!;
    return { q: q.text, o: it.p.map(k => q.options[k]) };
  });
}

async function record(sid: string, week: number, items: Item[], answers: unknown[], startedAt: number) {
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
  const ins = await db().from('quiz_attempts').insert({
    student_id: sid, week, score, total, pct,
    answers: answers.slice(0, total), duration_sec: Math.round((Date.now() - startedAt) / 1000)
  });
  if (ins.error) {
    if (ins.error.code === '23505') throw new HttpError(409, 'Kuiz minggu ini sudah dijawab.');
    throw new Error(ins.error.message);
  }
  await db().from('quiz_sessions').delete().eq('student_id', sid).eq('week', week);
  return { score, total, pct, review };
}

export async function startQuiz(sid: string, week: number) {
  const [weeks, settings, state] = await Promise.all([getWeeks(), getSettings(), getStudentState(sid)]);
  const w = weeks.find(x => x.n === week);
  if (!w) throw new HttpError(404, 'Minggu tidak wujud');
  if (state.attempts[week]) throw new HttpError(409, 'Kuiz minggu ini sudah dijawab.');
  const u = unlocked(w, state.attempts, settings);
  if (!u.ok) throw new HttpError(403, u.why);
  const req = requirement(state.progress[week], await getVideos(week), settings);
  if (!req.ok) throw new HttpError(403, 'Syarat tontonan belum dipenuhi.');

  const existing = must(await db().from('quiz_sessions').select('*').eq('student_id', sid).eq('week', week).maybeSingle()) as
    { started_at: string; items: Item[] } | null;
  if (existing) {
    const started = new Date(existing.started_at).getTime();
    if (Date.now() > started + w.quiz_minutes * 60000 + GRACE_MS) {
      await record(sid, week, existing.items, [], started);
      throw new HttpError(410, 'Masa kuiz telah tamat dan jawapan direkod. Hubungi pensyarah jika perlu diulang.');
    }
    const map = await loadQuestions(existing.items.map(i => i.id));
    return { started, minutes: w.quiz_minutes, questions: render(existing.items, map), now: Date.now() };
  }

  const pool = must(await db().from('questions').select('*').in('week', w.quiz_from).eq('active', true)) as Question[];
  if (!pool.length) throw new HttpError(500, 'Tiada soalan aktif untuk kuiz ini. Hubungi pensyarah.');
  const items: Item[] = shuffle(pool).slice(0, w.quiz_count)
    .map(q => ({ id: q.id, p: shuffle(q.options.map((_, i) => i)) }));
  const t = Date.now();
  const ins = await db().from('quiz_sessions').insert({ student_id: sid, week, items, started_at: new Date(t).toISOString() });
  if (ins.error && ins.error.code !== '23505') throw new Error(ins.error.message);
  if (ins.error) return startQuiz(sid, week); // sesi dicipta serentak di tab lain
  const map = new Map(pool.map(q => [q.id, q]));
  return { started: t, minutes: w.quiz_minutes, questions: render(items, map), now: Date.now() };
}

export async function submitQuiz(sid: string, week: number, answers: unknown[]) {
  const sess = must(await db().from('quiz_sessions').select('*').eq('student_id', sid).eq('week', week).maybeSingle()) as
    { started_at: string; items: Item[] } | null;
  if (!sess) {
    const done = must(await db().from('quiz_attempts').select('id').eq('student_id', sid).eq('week', week).maybeSingle());
    throw new HttpError(done ? 409 : 404, done ? 'Kuiz minggu ini sudah dijawab.' : 'Sesi kuiz tidak ditemui. Sila buka kuiz semula.');
  }
  const w = (await getWeeks()).find(x => x.n === week)!;
  const started = new Date(sess.started_at).getTime();
  const late = Date.now() > started + w.quiz_minutes * 60000 + GRACE_MS;
  return record(sid, week, sess.items, late ? [] : (Array.isArray(answers) ? answers : []), started);
}
