import 'server-only';
import { randomInt } from 'crypto';
import { db } from './db';
import { Entry, Format, LETTERS, Match, Person, TEvent, Tour } from './tourney';

function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Petak undian bagi n penyertaan.
 * Liga: huruf kumpulan diagih sama rata (A, B, C ... berulang).
 * Kalah mati: bilangan perlawanan penuh = n − saiz/2; selebihnya dapat BYE (seorang sahaja dalam perlawanan),
 * supaya tiada dua BYE bertemu dan tiada perlawanan kosong (jika n ≥ saiz/2).
 */
export function buildPool(format: Format, groups: number, bracket: number, n: number): string[] {
  if (n <= 0) return [];
  if (format === 'liga') return shuffle(Array.from({ length: n }, (_, i) => LETTERS[i % groups]));
  const matches = bracket / 2;
  const order = shuffle(Array.from({ length: matches }, (_, i) => i + 1));
  const out: number[] = [];
  if (n <= matches) {
    order.slice(0, n).forEach(m => out.push(m * 2 - randomInt(2)));
  } else {
    const full = n - matches;
    order.forEach((m, i) => { if (i < full) out.push(m * 2 - 1, m * 2); else out.push(m * 2 - randomInt(2)); });
  }
  return shuffle(out.map(String));
}

export const pickRandom = (pool: string[]) => {
  const i = randomInt(pool.length);
  return { slot: pool[i], rest: [...pool.slice(0, i), ...pool.slice(i + 1)] };
};

type Row = { id: string; event_id: string; slot: string | null; drawn_at: string | null; p1: string; n1: string; k1: string; p2: string | null; n2: string | null; k2: string | null };

/** Semua pertandingan bagi satu sesi, dengan kategori dan penyertaan. */
export async function getTours(tid: number, publicOnly = false): Promise<Tour[]> {
  const sql = db();
  const tours = await sql<{ id: string; name: string; status: Tour['status']; multi: boolean; tables: number; minutes: number; created_at: string }[]>`
    select id, name, status, multi_event as multi, (to_jsonb(tournaments.*)->>'tables')::int as tables, (to_jsonb(tournaments.*)->>'match_minutes')::int as minutes, created_at from tournaments where term_id = ${tid}
    ${publicOnly ? sql`and status <> 'draf'` : sql``} order by created_at desc`;
  if (!tours.length) return [];
  const ids = tours.map(t => t.id);
  const [evs, rows, ms] = await Promise.all([
    sql<{ id: string; tournament_id: string; kind: TEvent['kind']; gender: TEvent['gender']; format: Format; groups: number; bracket: number; pool: string[] }[]>`
      select id, tournament_id, kind, gender, format, groups, bracket, pool
      from t_events where tournament_id in ${sql(ids)} order by array_position(array['single','double','mixed'], kind), array_position(array['L','P','all'], gender)`,
    sql<Row[]>`select e.id, e.event_id, e.slot, e.drawn_at, a.id as p1, a.nama as n1, a.kumpulan as k1, b.id as p2, b.nama as n2, b.kumpulan as k2
      from t_entries e join t_events v on v.id = e.event_id join students a on a.id = e.p1 left join students b on b.id = e.p2
      where v.tournament_id in ${sql(ids)} order by e.created_at`,
    sql<(Omit<Match, 'umpire'> & { uid: string | null; unama: string | null })[]>`select m.id, m.event_id, m.round, m.num, m.grp, m.e1, m.e2, m.status, m.table_no,
      m.sets, m.winner, m.walkover, m.seq, m.called_at, m.finished_at, m.scored_by, s.id as uid, s.nama as unama
      from t_matches m join t_events v on v.id = m.event_id left join students s on s.id = m.umpire
      where v.tournament_id in ${sql(ids)} order by m.round, m.num, m.grp`.catch(() => [])
  ]);
  const P = (id: string, nama: string, kumpulan: string): Person => ({ id, nama, kumpulan });
  return tours.map(t => ({
    ...t, tables: t.tables || 3, minutes: t.minutes || 15,
    events: evs.filter(e => e.tournament_id === t.id).map(e => ({
      id: e.id, kind: e.kind, gender: e.gender, format: e.format, groups: e.groups, bracket: e.bracket, poolLeft: e.pool.length, pool: [...e.pool],
      matches: ms.filter(m => m.event_id === e.id).map(({ uid, unama, ...m }) => ({ ...m, umpire: uid ? { id: uid, nama: unama! } : null })),
      entries: rows.filter(r => r.event_id === e.id).map((r): Entry => ({
        id: r.id, slot: r.slot, drawn_at: r.drawn_at, p1: P(r.p1, r.n1, r.k1), p2: r.p2 ? P(r.p2, r.n2!, r.k2!) : null
      }))
    }))
  }));
}

export type Invite = { id: string; event_id: string; other: Person };
export async function getInvites(sid: string) {
  const sql = db();
  const [inc, out] = await Promise.all([
    sql<{ id: string; event_id: string; oid: string; nama: string; kumpulan: string }[]>`select r.id, r.event_id, s.id as oid, s.nama, s.kumpulan
      from t_requests r join students s on s.id = r.from_id where r.to_id = ${sid} and r.status = 'pending' order by r.created_at`,
    sql<{ id: string; event_id: string; oid: string; nama: string; kumpulan: string }[]>`select r.id, r.event_id, s.id as oid, s.nama, s.kumpulan
      from t_requests r join students s on s.id = r.to_id where r.from_id = ${sid} and r.status = 'pending' order by r.created_at`
  ]);
  const map = (r: { id: string; event_id: string; oid: string; nama: string; kumpulan: string }): Invite => ({ id: r.id, event_id: r.event_id, other: { id: r.oid, nama: r.nama, kumpulan: r.kumpulan } });
  return { incoming: inc.map(map), outgoing: out.map(map) };
}

/** Bilangan jemputan yang menunggu jawapan pelajar (untuk lencana di laman utama). Selamat jika jadual belum wujud. */
export async function pendingInvites(sid: string) {
  try {
    const [r] = await db()<{ n: number }[]>`select count(*)::int as n from t_requests r join t_events e on e.id = r.event_id
      join tournaments t on t.id = e.tournament_id where r.to_id = ${sid} and r.status = 'pending' and t.status = 'daftar'`;
    return r?.n || 0;
  } catch { return 0; }
}
