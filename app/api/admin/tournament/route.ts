import { db } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError } from '@/lib/session';
import { requireAdminWrite } from '@/lib/term';
import { buildPool, pickRandom } from '@/lib/tournament';
import { dispatch, finish, generate, reassignUmpire, resetDownstream, resolve } from '@/lib/matches';
import { CATS, Format, Gender, Kind, TStatus, catLabel, checkSets } from '@/lib/tourney';

type EvIn = { kind?: Kind; gender?: Gender; on?: boolean; format?: Format; groups?: number; bracket?: number };
type B = { action?: string; id?: string; name?: string; multi?: boolean; events?: EvIn[]; status?: TStatus; event?: string; entry?: string;
  match?: string; sets?: unknown; walkover?: number; student?: string | null; tables?: number; minutes?: number };
const uuid = (x: unknown) => { const s = String(x || ''); if (!/^[0-9a-f-]{36}$/i.test(s)) throw new HttpError(400, 'Data tidak sah'); return s; };
const NEXT: Record<TStatus, TStatus[]> = { draf: ['daftar'], daftar: ['draf', 'undi'], undi: ['daftar', 'main', 'tamat'], main: ['undi', 'tamat'], tamat: ['undi', 'main'] };

function cleanEvents(list: EvIn[] | undefined) {
  const out = CATS.map(({ kind: k, gender: g }) => {
    const e = (list || []).find(x => x.kind === k && (x.gender || 'all') === g) || {};
    const format: Format = e.format === 'liga' ? 'liga' : 'kalah';
    const groups = Math.max(1, Math.min(16, Math.round(Number(e.groups) || 8)));
    const bracket = [4, 8, 16, 32, 64].includes(Number(e.bracket)) ? Number(e.bracket) : 32;
    return { kind: k, gender: g, on: !!e.on, format, groups, bracket };
  });
  if (!out.some(e => e.on)) throw new HttpError(400, 'Pilih sekurang-kurangnya satu kategori.');
  return out;
}

export async function POST(req: Request) {
  return handle(async () => {
    const T = (await requireAdminWrite()).id;
    const b = await body<B>(req);
    const sql = db();

    return await sql.begin(async tx => {
      const tour = async (id: string) => {
        const [t] = await tx<{ id: string; status: TStatus }[]>`select id, status from tournaments where id = ${id} and term_id = ${T} for update`;
        if (!t) throw new HttpError(404, 'Pertandingan tidak ditemui dalam sesi ini.');
        return t;
      };
      const event = async (id: string) => {
        const [e] = await tx<{ id: string; tournament_id: string; kind: Kind; gender: Gender; format: Format; groups: number; bracket: number; pool: string[]; status: TStatus }[]>`
          select e.id, e.tournament_id, e.kind, e.gender, e.format, e.groups, e.bracket, e.pool, t.status
          from t_events e join tournaments t on t.id = e.tournament_id where e.id = ${id} and t.term_id = ${T} for update of e`;
        if (!e) throw new HttpError(404, 'Kategori tidak ditemui.');
        return e;
      };
      /** Kosongkan undian dan sediakan petak baharu mengikut bilangan penyertaan semasa. */
      const reset = async (e: { id: string; kind: Kind; gender: Gender; format: Format; groups: number; bracket: number }) => {
        const [c] = await tx<{ n: number }[]>`select count(*)::int as n from t_entries where event_id = ${e.id}`;
        if (e.format === 'kalah' && c.n > e.bracket) throw new HttpError(400, `${catLabel(e.kind, e.gender)}: ${c.n} penyertaan melebihi saiz carta ${e.bracket}.`);
        if (e.format === 'liga' && c.n > 0 && c.n < e.groups) throw new HttpError(400, `${catLabel(e.kind, e.gender)}: hanya ${c.n} penyertaan untuk ${e.groups} kumpulan. Kurangkan bilangan kumpulan.`);
        await tx`update t_entries set slot = null, drawn_at = null where event_id = ${e.id}`;
        await tx`update t_events set pool = ${buildPool(e.format, e.groups, e.bracket, c.n)}::text[] where id = ${e.id}`;
      };

      switch (b.action) {
        case 'create': {
          const name = String(b.name ?? '').trim().slice(0, 100);
          if (!name) throw new HttpError(400, 'Sila isi nama pertandingan.');
          const evs = cleanEvents(b.events).filter(e => e.on);
          const [t] = await tx<{ id: string }[]>`insert into tournaments (term_id, name, multi_event) values (${T}, ${name}, ${!!b.multi}) returning id`;
          for (const e of evs) await tx`insert into t_events (tournament_id, kind, gender, format, groups, bracket) values (${t.id}, ${e.kind}, ${e.gender}, ${e.format}, ${e.groups}, ${e.bracket})`;
          return ok({ id: t.id });
        }
        case 'update': {
          const t = await tour(uuid(b.id));
          if (t.status === 'undi' || t.status === 'tamat') throw new HttpError(400, 'Tetapan tidak boleh diubah selepas undian bermula. Kembali ke peringkat Pendaftaran dahulu.');
          const name = String(b.name ?? '').trim().slice(0, 100);
          if (!name) throw new HttpError(400, 'Sila isi nama pertandingan.');
          await tx`update tournaments set name = ${name}, multi_event = ${!!b.multi} where id = ${t.id}`;
          for (const e of cleanEvents(b.events)) {
            if (e.on) {
              await tx`insert into t_events (tournament_id, kind, gender, format, groups, bracket) values (${t.id}, ${e.kind}, ${e.gender}, ${e.format}, ${e.groups}, ${e.bracket})
                on conflict (tournament_id, kind, gender) do update set format = excluded.format, groups = excluded.groups, bracket = excluded.bracket`;
            } else {
              const [c] = await tx<{ n: number }[]>`select count(*)::int as n from t_entries e join t_events v on v.id = e.event_id where v.tournament_id = ${t.id} and v.kind = ${e.kind} and v.gender = ${e.gender}`;
              if (c?.n) throw new HttpError(400, `Kategori ${catLabel(e.kind, e.gender)} sudah ada ${c.n} penyertaan dan tidak boleh dibuang.`);
              await tx`delete from t_events where tournament_id = ${t.id} and kind = ${e.kind} and gender = ${e.gender}`;
            }
          }
          return ok();
        }
        case 'status': {
          const t = await tour(uuid(b.id));
          const to = b.status as TStatus;
          if (!NEXT[t.status]?.includes(to)) throw new HttpError(400, 'Perubahan peringkat tidak dibenarkan.');
          if (to === 'undi' && t.status === 'daftar') {
            await tx`update t_requests set status = 'cancelled', responded_at = now() where status = 'pending'
              and event_id in (select id from t_events where tournament_id = ${t.id})`;
            const evs = await tx<{ id: string; kind: Kind; gender: Gender; format: Format; groups: number; bracket: number }[]>`
              select id, kind, gender, format, groups, bracket from t_events where tournament_id = ${t.id} for update`;
            for (const e of evs) await reset(e);
          }
          if (to === 'main' && t.status === 'undi') {
            await tx`update tournaments set status = 'main' where id = ${t.id}`;
            await generate(tx, t.id);
            await dispatch(tx, { tid: t.id, termId: T });
            return ok();
          }
          if (to === 'main' && t.status === 'tamat') {
            const [c] = await tx<{ n: number }[]>`select count(*)::int as n from t_matches where event_id in (select id from t_events where tournament_id = ${t.id})`;
            if (!c.n) throw new HttpError(400, 'Belum ada perlawanan. Kembali ke Undian dahulu.');
            await tx`update tournaments set status = 'main' where id = ${t.id}`;
            await dispatch(tx, { tid: t.id, termId: T });
            return ok();
          }
          if (to === 'undi' && (t.status === 'main' || t.status === 'tamat')) {
            await tx`delete from t_matches where event_id in (select id from t_events where tournament_id = ${t.id})`;
          }
          if (to === 'daftar' && t.status === 'undi') {
            await tx`update t_entries set slot = null, drawn_at = null where event_id in (select id from t_events where tournament_id = ${t.id})`;
            await tx`update t_events set pool = '{}' where tournament_id = ${t.id}`;
          }
          await tx`update tournaments set status = ${to} where id = ${t.id}`;
          return ok();
        }
        case 'autoDraw': {
          const e = await event(uuid(b.event));
          if (e.status !== 'undi') throw new HttpError(400, 'Undian hanya dalam peringkat Undian.');
          const left = await tx<{ id: string }[]>`select id from t_entries where event_id = ${e.id} and slot is null order by random()`;
          let pool = e.pool;
          for (const x of left) {
            if (!pool.length) break;
            const p = pickRandom(pool); pool = p.rest;
            await tx`update t_entries set slot = ${p.slot}, drawn_at = now() where id = ${x.id}`;
          }
          await tx`update t_events set pool = ${pool}::text[] where id = ${e.id}`;
          return ok({ drawn: left.length });
        }
        case 'resetDraw': {
          const e = await event(uuid(b.event));
          if (e.status !== 'undi') throw new HttpError(400, 'Undian hanya boleh diset semula dalam peringkat Undian.');
          await reset(e);
          return ok();
        }
        case 'removeEntry': {
          const [x] = await tx<{ event_id: string }[]>`select event_id from t_entries where id = ${uuid(b.entry)}`;
          if (!x) return ok();
          const e = await event(x.event_id);
          if (e.status === 'tamat' || e.status === 'main') throw new HttpError(400, 'Penyertaan tidak boleh dibuang selepas perlawanan bermula. Kembali ke peringkat Undian dahulu.');
          await tx`delete from t_entries where id = ${uuid(b.entry)}`;
          if (e.status === 'undi') { await reset(e); return ok({ note: 'Undian kategori ini telah diset semula.' }); }
          return ok();
        }
        case 'tables': {
          const t = await tour(uuid(b.id));
          const n = Math.max(1, Math.min(30, Math.round(Number(b.tables) || 0)));
          const mins = Math.max(5, Math.min(60, Math.round(Number(b.minutes) || 15)));
          await tx`update tournaments set tables = ${n}, match_minutes = ${mins} where id = ${t.id}`;
          await dispatch(tx, { tid: t.id, termId: T });
          return ok();
        }
        case 'dispatch': {
          const t = await tour(uuid(b.id));
          await dispatch(tx, { tid: t.id, termId: T });
          return ok();
        }
        case 'score': case 'reumpire': case 'uncall': case 'undo': {
          const [m] = await tx<{ id: string; tid: string; status: string; event_id: string; round: number; num: number; grp: string | null; umpire: string | null; format: string; tstatus: string }[]>`
            select m.id, t.id as tid, m.status, m.event_id, m.round, m.num, m.grp, m.umpire, e.format, t.status as tstatus
            from t_matches m join t_events e on e.id = m.event_id join tournaments t on t.id = e.tournament_id
            where m.id = ${uuid(b.match)} and t.term_id = ${T}`;
          if (!m) throw new HttpError(404, 'Perlawanan tidak ditemui.');
          await tour(m.tid); // kunci baris pertandingan
          const c = { tid: m.tid, termId: T };
          if (b.action === 'score') {
            if (!['sedia', 'main', 'selesai'].includes(m.status)) throw new HttpError(400, 'Perlawanan ini belum mempunyai dua pemain.');
            if (b.walkover === 1 || b.walkover === 2) { await finish(tx, c, m.id, b.walkover, null, 'pensyarah'); return ok(); }
            const r = checkSets(b.sets);
            if ('error' in r) throw new HttpError(400, r.error);
            await finish(tx, c, m.id, r.win, r.sets, 'pensyarah');
            return ok();
          }
          if (b.action === 'reumpire') {
            let manual: string | null = null;
            if (b.student) {
              const [s] = await tx`select id from students where id = ${uuid(b.student)} and term_id = ${T}`;
              if (!s) throw new HttpError(404, 'Pelajar tidak ditemui.');
              manual = String(b.student);
            }
            const u = await reassignUmpire(tx, c, m.id, manual ? null : m.umpire, manual);
            return ok({ note: u ? 'Umpire ditukar.' : 'Tiada calon umpire yang lapang. Pilih secara manual.' });
          }
          if (b.action === 'uncall') {
            if (m.status !== 'main') throw new HttpError(400, 'Perlawanan ini tidak sedang berlangsung.');
            const [s] = await tx<{ s: number }[]>`select coalesce(max(m.seq), 0)::int + 1 as s from t_matches m join t_events e on e.id = m.event_id where e.tournament_id = ${m.tid}`;
            await tx`update t_matches set status = 'sedia', table_no = null, umpire = null, called_at = null, declined = '{}', seq = ${s.s} where id = ${m.id}`;
            await dispatch(tx, c);
            return ok({ note: 'Perlawanan dipulangkan ke hujung giliran.' });
          }
          // undo: batalkan keputusan
          if (m.status !== 'selesai') throw new HttpError(400, 'Perlawanan ini belum ada keputusan.');
          if (m.format === 'kalah') await resetDownstream(tx, m);
          await tx`update t_matches set status = 'sedia', winner = null, sets = null, walkover = false, finished_at = null, table_no = null, umpire = null, scored_by = null where id = ${m.id}`;
          if (m.format === 'kalah') await resolve(tx, m.event_id);
          return ok({ note: 'Keputusan dibatalkan. Perlawanan kembali ke giliran.' });
        }
        case 'delete': {
          const t = await tour(uuid(b.id));
          await tx`delete from tournaments where id = ${t.id}`;
          return ok();
        }
        default:
          throw new HttpError(400, 'Tindakan tidak dikenali');
      }
    });
  });
}
