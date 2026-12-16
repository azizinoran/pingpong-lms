import 'server-only';
import type postgres from 'postgres';
import { HttpError } from './session';
import { LETTERS, roundsOf } from './tourney';

type Tx = postgres.TransactionSql;
type EvRow = { id: string; format: 'liga' | 'kalah'; groups: number; bracket: number };
type MRow = { id: string; event_id: string; round: number; num: number; grp: string | null; e1: string | null; e2: string | null; status: string; table_no: number | null; umpire: string | null; declined: string[]; winner: string | null; seq: number; finished_at: string | null };

const REST_MS = 3 * 60 * 1000; // pemain yang baru selesai diberi rehat jika ada perlawanan lain yang sedia

async function nextSeq(tx: Tx, tid: string) {
  const [r] = await tx<{ s: number }[]>`select coalesce(max(m.seq), 0)::int as s from t_matches m join t_events e on e.id = m.event_id where e.tournament_id = ${tid}`;
  return r.s + 1;
}

/** Jana semua perlawanan apabila pertandingan masuk peringkat Perlawanan. */
export async function generate(tx: Tx, tid: string) {
  await tx`delete from t_matches where event_id in (select id from t_events where tournament_id = ${tid})`;
  const evs = await tx<EvRow[]>`select id, format, groups, bracket from t_events where tournament_id = ${tid}`;
  for (const e of evs) {
    const entries = await tx<{ id: string; slot: string | null }[]>`select id, slot from t_entries where event_id = ${e.id}`;
    if (entries.some(x => !x.slot)) throw new HttpError(400, 'Masih ada penyertaan yang belum diundi. Tekan "Undi baki secara automatik" dahulu.');
    if (e.format === 'liga') {
      for (const g of LETTERS.slice(0, e.groups)) {
        const ids: (string | null)[] = entries.filter(x => x.slot === g).map(x => x.id);
        if (ids.length < 2) continue;
        if (ids.length % 2) ids.push(null);
        const n = ids.length, half = n / 2, arr = [...ids];
        for (let r = 1; r < n; r++) {
          let k = 0;
          for (let i = 0; i < half; i++) {
            const a = arr[i], b = arr[n - 1 - i];
            if (a && b) { k++; await tx`insert into t_matches (event_id, round, num, grp, e1, e2, status) values (${e.id}, ${r}, ${k}, ${g}, ${a}, ${b}, 'sedia')`; }
          }
          arr.splice(1, 0, arr.pop()!); // kaedah bulatan: putar semua kecuali yang pertama
        }
      }
    } else {
      const R = roundsOf(e.bracket);
      for (let r = 1; r <= R; r++) {
        const count = e.bracket / 2 ** r;
        for (let m = 1; m <= count; m++) await tx`insert into t_matches (event_id, round, num) values (${e.id}, ${r}, ${m})`;
      }
      await resolve(tx, e.id, entries);
    }
  }
  // giliran: ikut pusingan, kemudian selang-seli kategori/kumpulan
  const ready = await tx<{ id: string }[]>`select m.id from t_matches m join t_events e on e.id = m.event_id
    where e.tournament_id = ${tid} and m.status = 'sedia' order by m.round, m.num, m.grp, e.kind, e.gender`;
  let s = 1;
  for (const r of ready) await tx`update t_matches set seq = ${s++} where id = ${r.id}`;
}

/** Kalah mati: isi pemain pusingan seterusnya, jalankan BYE dan perlawanan kosong. */
export async function resolve(tx: Tx, eventId: string, entries?: { id: string; slot: string | null }[]) {
  const ents = entries || await tx<{ id: string; slot: string | null }[]>`select id, slot from t_entries where event_id = ${eventId}`;
  const bySlot = new Map(ents.filter(x => x.slot).map(x => [Number(x.slot), x.id]));
  const ms = await tx<MRow[]>`select id, event_id, round, num, grp, e1, e2, status, table_no, umpire, declined, winner, seq, finished_at
    from t_matches where event_id = ${eventId} order by round, num`;
  const key = (r: number, n: number) => `${r}:${n}`;
  const M = new Map(ms.map(m => [key(m.round, m.num), m]));
  const [ev] = await tx<{ tournament_id: string }[]>`select tournament_id from t_events where id = ${eventId}`;
  let seq = 0;
  for (const m of ms) {
    if (['main', 'selesai', 'bye', 'kosong', 'sedia'].includes(m.status)) continue;
    let a: string | null, b: string | null, da = true, db = true;
    if (m.round === 1) { a = bySlot.get(m.num * 2 - 1) || null; b = bySlot.get(m.num * 2) || null; }
    else {
      const fa = M.get(key(m.round - 1, m.num * 2 - 1))!, fb = M.get(key(m.round - 1, m.num * 2))!;
      const side = (f: MRow) => (f.status === 'selesai' || f.status === 'bye') ? { v: f.winner, d: true } : f.status === 'kosong' ? { v: null, d: true } : { v: null, d: false };
      const sa = side(fa), sb = side(fb); a = sa.v; b = sb.v; da = sa.d; db = sb.d;
    }
    if (da && db) {
      if (a && b) {
        if (!seq) seq = await nextSeq(tx, ev.tournament_id); else seq++;
        m.status = 'sedia'; m.seq = seq;
        await tx`update t_matches set e1 = ${a}, e2 = ${b}, status = 'sedia', seq = ${seq} where id = ${m.id}`;
      } else if (a || b) {
        m.status = 'bye'; m.winner = a || b;
        await tx`update t_matches set e1 = ${a}, e2 = ${b}, status = 'bye', winner = ${a || b}, finished_at = now() where id = ${m.id}`;
      } else {
        m.status = 'kosong';
        await tx`update t_matches set e1 = null, e2 = null, status = 'kosong' where id = ${m.id}`;
      }
    } else if (a !== m.e1 || b !== m.e2) {
      await tx`update t_matches set e1 = ${a}, e2 = ${b} where id = ${m.id}`;
    }
  }
}

/** Kosongkan perlawanan selepas perlawanan ini (untuk pembetulan keputusan kalah mati). */
export async function resetDownstream(tx: Tx, m: { event_id: string; round: number; num: number }) {
  const [n] = await tx<MRow[]>`select * from t_matches where event_id = ${m.event_id} and round = ${m.round + 1} and num = ${Math.ceil(m.num / 2)} and grp is null`;
  if (!n) return;
  if (n.status === 'main' || n.status === 'selesai') throw new HttpError(409, 'Perlawanan pusingan seterusnya sudah bermula/selesai. Betulkan keputusan itu dahulu.');
  if (n.status === 'bye' || n.status === 'kosong') await resetDownstream(tx, n);
  await tx`update t_matches set status = 'tunggu', e1 = null, e2 = null, winner = null, finished_at = null where id = ${n.id}`;
}

type Ctx = { tid: string; termId: number };

/** Orang (pelajar) bagi setiap penyertaan. */
async function people(tx: Tx, tid: string) {
  const rows = await tx<{ id: string; p1: string; p2: string | null; event_id: string; slot: string | null }[]>`
    select x.id, x.p1, x.p2, x.event_id, x.slot from t_entries x join t_events e on e.id = x.event_id where e.tournament_id = ${tid}`;
  return new Map(rows.map(r => [r.id, r]));
}

/** Pilih umpire: kalah mati = yang kalah di meja sama; liga = ahli kumpulan yang lapang; selain itu calon paling adil. */
async function chooseUmpire(tx: Tx, c: Ctx, m: MRow, table: number, busy: Set<string>, P: Awaited<ReturnType<typeof people>>, soon: Set<string>) {
  const players = new Set([m.e1, m.e2].flatMap(e => { const x = e ? P.get(e) : null; return x ? [x.p1, x.p2].filter(Boolean) as string[] : []; }));
  // akaun ujian dan pelajar sebenar tidak menjadi umpire bagi satu sama lain
  const tests = new Set((await tx<{ id: string }[]>`select id from students where term_id = ${c.termId} and matrik ilike 'UJI%'`).map(r => r.id));
  const testMatch = players.size > 0 && [...players].every(p => tests.has(p));
  const bad = (sid: string) => busy.has(sid) || players.has(sid) || m.declined.includes(sid) || tests.has(sid) !== testMatch;
  const [ev] = await tx<{ format: string }[]>`select format from t_events where id = ${m.event_id}`;

  if (ev.format === 'kalah') {
    const [last] = await tx<{ e1: string | null; e2: string | null; winner: string | null; format: string }[]>`
      select m.e1, m.e2, m.winner, e.format from t_matches m join t_events e on e.id = m.event_id
      where e.tournament_id = ${c.tid} and m.table_no = ${table} and m.status = 'selesai' and not m.walkover order by m.finished_at desc limit 1`;
    if (last && last.format === 'kalah' && last.winner) {
      const loser = P.get(last.winner === last.e1 ? last.e2! : last.e1!);
      for (const sid of [loser?.p1, loser?.p2]) if (sid && !bad(sid)) return sid;
    }
  }
  const duties = new Map((await tx<{ umpire: string; n: number }[]>`select m.umpire, count(*)::int as n from t_matches m join t_events e on e.id = m.event_id
    where e.tournament_id = ${c.tid} and m.umpire is not null and m.status in ('main', 'selesai') group by m.umpire`).map(r => [r.umpire, r.n]));
  const rank = (ids: string[]) => ids.filter(sid => !bad(sid))
    .map(sid => ({ sid, k: [soon.has(sid) ? 1 : 0, duties.get(sid) || 0, Math.random()] }))
    .sort((x, y) => x.k[0] - y.k[0] || x.k[1] - y.k[1] || x.k[2] - y.k[2])[0]?.sid || null;

  if (ev.format === 'liga' && m.grp) {
    const mates = [...P.values()].filter(x => x.event_id === m.event_id && x.slot === m.grp).flatMap(x => [x.p1, x.p2].filter(Boolean) as string[]);
    const pick = rank(mates);
    if (pick) return pick;
  }
  // calon umum: semua pelajar sesi ini; utamakan yang tiada perlawanan berbaki (tidak menyertai / sudah tersingkir)
  const all = await tx<{ id: string }[]>`select id from students where term_id = ${c.termId}`;
  const pending = new Set<string>();
  for (const x of await tx<{ e1: string | null; e2: string | null }[]>`select m.e1, m.e2 from t_matches m join t_events e on e.id = m.event_id
    where e.tournament_id = ${c.tid} and m.status in ('tunggu', 'sedia', 'main')`) {
    for (const e of [x.e1, x.e2]) { const p = e ? P.get(e) : null; if (p) { pending.add(p.p1); if (p.p2) pending.add(p.p2); } }
  }
  const free = all.map(a => a.id);
  return rank(free.filter(s => !pending.has(s))) || rank(free);
}

/** Panggil perlawanan ke meja yang kosong. */
export async function dispatch(tx: Tx, c: Ctx) {
  const [t] = await tx<{ tables: number; status: string }[]>`select tables, status from tournaments where id = ${c.tid}`;
  if (t.status !== 'main') return;
  const P = await people(tx, c.tid);
  const all = await tx<MRow[]>`select m.id, m.event_id, m.round, m.num, m.grp, m.e1, m.e2, m.status, m.table_no, m.umpire, m.declined, m.winner, m.seq, m.finished_at
    from t_matches m join t_events e on e.id = m.event_id where e.tournament_id = ${c.tid} and m.status in ('main', 'sedia', 'selesai')`;
  const persons = (e: string | null) => { const x = e ? P.get(e) : null; return x ? [x.p1, x.p2].filter(Boolean) as string[] : []; };
  const busy = new Set<string>(), used = new Set<number>();
  for (const m of all.filter(x => x.status === 'main')) {
    [...persons(m.e1), ...persons(m.e2)].forEach(s => busy.add(s));
    if (m.umpire) busy.add(m.umpire);
    if (m.table_no) used.add(m.table_no);
  }
  const lastDone = new Map<string, number>();
  for (const m of all.filter(x => x.status === 'selesai' && x.finished_at)) {
    const ts = new Date(m.finished_at!).getTime();
    for (const s of [...persons(m.e1), ...persons(m.e2)]) lastDone.set(s, Math.max(lastDone.get(s) || 0, ts));
  }
  const queue = all.filter(x => x.status === 'sedia').sort((a, b) => a.round - b.round || a.seq - b.seq);
  const soon = new Set(queue.slice(0, t.tables * 2).flatMap(m => [...persons(m.e1), ...persons(m.e2)]));
  const now = Date.now();
  for (let table = 1; table <= t.tables; table++) {
    if (used.has(table)) continue;
    const ok = (m: MRow, rest: boolean) => [...persons(m.e1), ...persons(m.e2)].every(s => !busy.has(s) && (!rest || now - (lastDone.get(s) || 0) > REST_MS));
    const m = queue.find(x => ok(x, true)) || queue.find(x => ok(x, false));
    if (!m) break;
    queue.splice(queue.indexOf(m), 1);
    [...persons(m.e1), ...persons(m.e2)].forEach(s => busy.add(s));
    const ump = await chooseUmpire(tx, c, m, table, busy, P, soon);
    if (ump) busy.add(ump);
    await tx`update t_matches set status = 'main', table_no = ${table}, umpire = ${ump}, called_at = now() where id = ${m.id}`;
    used.add(table);
  }
}

/** Tukar umpire bagi satu perlawanan yang sedang berlangsung. */
export async function reassignUmpire(tx: Tx, c: Ctx, matchId: string, exclude: string | null, manual?: string | null) {
  const [m] = await tx<MRow[]>`select * from t_matches where id = ${matchId}`;
  if (!m || m.status !== 'main') throw new HttpError(400, 'Perlawanan ini tidak sedang berlangsung.');
  const declined = exclude && !m.declined.includes(exclude) ? [...m.declined, exclude] : m.declined;
  let ump: string | null = manual || null;
  if (!manual) {
    const P = await people(tx, c.tid);
    const busy = new Set<string>();
    for (const x of await tx<MRow[]>`select m.* from t_matches m join t_events e on e.id = m.event_id where e.tournament_id = ${c.tid} and m.status = 'main' and m.id <> ${m.id}`) {
      for (const e of [x.e1, x.e2]) { const p = e ? P.get(e) : null; if (p) { busy.add(p.p1); if (p.p2) busy.add(p.p2); } }
      if (x.umpire) busy.add(x.umpire);
    }
    ump = await chooseUmpire(tx, c, { ...m, declined }, m.table_no || 0, busy, P, new Set());
  }
  await tx`update t_matches set umpire = ${ump}, declined = ${declined}::uuid[] where id = ${m.id}`;
  return ump;
}

/** Rekod keputusan dan panggil perlawanan seterusnya. */
export async function finish(tx: Tx, c: Ctx, matchId: string, win: 1 | 2, sets: [number, number][] | null, by: string) {
  const [m] = await tx<MRow[]>`select * from t_matches where id = ${matchId}`;
  if (!m || !m.e1 || !m.e2) throw new HttpError(400, 'Perlawanan ini belum mempunyai dua pemain.');
  const [ev] = await tx<{ format: string }[]>`select format from t_events where id = ${m.event_id}`;
  const newWinner = win === 1 ? m.e1 : m.e2;
  if (m.status === 'selesai' && ev.format === 'kalah' && m.winner !== newWinner) await resetDownstream(tx, m);
  await tx`update t_matches set status = 'selesai', winner = ${newWinner}, sets = ${sets ? tx.json(sets) : null}, walkover = ${!sets},
    finished_at = coalesce(finished_at, now()), scored_by = ${by} where id = ${m.id}`;
  if (ev.format === 'kalah') await resolve(tx, m.event_id);
  await dispatch(tx, c);
}
