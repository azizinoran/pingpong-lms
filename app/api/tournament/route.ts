import { db, isUnique } from '@/lib/db';
import { body, handle, ok } from '@/lib/api';
import { HttpError } from '@/lib/session';
import { requireActiveStudent } from '@/lib/term';
import { pickRandom } from '@/lib/tournament';
import { finish, reassignUmpire } from '@/lib/matches';
import { Gender, Kind, catLabel, checkSets, eligible, isTest, mixedOk } from '@/lib/tourney';

type B = { action?: string; event?: string; to?: string; request?: string; accept?: boolean; match?: string; sets?: unknown };
type Ev = { id: string; tournament_id: string; kind: Kind; gender: Gender; format: string; bracket: number; pool: string[]; status: string; term_id: number; multi: boolean };
const uuid = (x: unknown, what = 'Data') => { const s = String(x || ''); if (!/^[0-9a-f-]{36}$/i.test(s)) throw new HttpError(400, `${what} tidak sah`); return s; };

export async function POST(req: Request) {
  return handle(async () => {
    const me = await requireActiveStudent();
    const b = await body<B>(req);
    const sql = db();

    return await sql.begin(async tx => {
      /** Kunci baris kategori supaya tindakan serentak (cth. dua pelajar terima jemputan) diproses satu demi satu. */
      const lockEvent = async (id: string) => {
        const [e] = await tx<Ev[]>`select e.id, e.tournament_id, e.kind, e.gender, e.format, e.bracket, e.pool, t.status, t.term_id, t.multi_event as multi
          from t_events e join tournaments t on t.id = e.tournament_id where e.id = ${id} for update of e`;
        if (!e || e.term_id !== me.tid) throw new HttpError(404, 'Kategori pertandingan tidak ditemui.');
        return e;
      };
      const entryOf = async (ev: string, sid: string) => {
        const [x] = await tx<{ id: string; slot: string | null; p1: string; p2: string | null }[]>`
          select id, slot, p1, p2 from t_entries where event_id = ${ev} and (p1 = ${sid} or p2 = ${sid})`;
        return x || null;
      };
      const needOpen = (e: Ev) => { if (e.status !== 'daftar') throw new HttpError(403, 'Pendaftaran pertandingan ini sudah ditutup.'); };
      const needRoom = async (e: Ev) => {
        if (e.format !== 'kalah') return;
        const [c] = await tx<{ n: number }[]>`select count(*)::int as n from t_entries where event_id = ${e.id}`;
        if (c.n >= e.bracket) throw new HttpError(409, `Kategori ${catLabel(e.kind, e.gender)} sudah penuh (${e.bracket} penyertaan).`);
      };
      /** Jika pensyarah hadkan satu kategori: semak pelajar belum menyertai kategori lain dalam pertandingan yang sama. */
      const needFree = async (e: Ev, sid: string, who: string) => {
        if (e.multi) return;
        const [o] = await tx<{ kind: Kind; gender: Gender }[]>`select v.kind, v.gender from t_entries x join t_events v on v.id = x.event_id
          where v.tournament_id = ${e.tournament_id} and v.id <> ${e.id} and (x.p1 = ${sid} or x.p2 = ${sid}) limit 1`;
        if (o) throw new HttpError(409, `${who} sudah menyertai kategori ${catLabel(o.kind, o.gender)}. Pertandingan ini hanya membenarkan satu kategori bagi setiap pelajar.`);
      };
      /** Selepas menyertai satu kategori (mod satu kategori), batalkan jemputan yang menunggu dalam kategori lain. */
      const dropOther = async (e: Ev, ids: string[]) => {
        if (e.multi) return;
        await tx`update t_requests set status = 'cancelled', responded_at = now() where status = 'pending'
          and event_id in (select id from t_events where tournament_id = ${e.tournament_id} and id <> ${e.id})
          and (from_id in ${tx(ids)} or to_id in ${tx(ids)})`;
      };
      const needSex = (e: Ev, p: { nama: string; sex: string | null }, who: string) => {
        if (!eligible(e.gender, p.nama, p.sex)) throw new HttpError(403, `${catLabel(e.kind, e.gender)} hanya untuk pelajar ${e.gender === 'L' ? 'lelaki' : 'perempuan'}${who === 'Anda' ? '' : ` (${who})`}.`);
      };
      const nameOf = async (sid: string) => {
        const [s] = await tx<{ nama: string; matrik: string; sex: string | null; term_id: number }[]>`select nama, matrik, to_jsonb(students.*)->>'sex' as sex, term_id from students where id = ${sid}`;
        if (!s || s.term_id !== me.tid || isTest(s.matrik) !== isTest(me.matrik)) throw new HttpError(404, 'Pelajar tidak ditemui dalam kelas ini.');
        return s;
      };
      const mine = () => nameOf(me.sid);

      switch (b.action) {
        case 'join': {
          const e = await lockEvent(uuid(b.event, 'Kategori'));
          needOpen(e);
          if (e.kind !== 'single') throw new HttpError(400, 'Kategori ini memerlukan rakan. Hantar jemputan kepada rakan sekelas.');
          if (await entryOf(e.id, me.sid)) throw new HttpError(409, 'Anda sudah mendaftar dalam kategori ini.');
          needSex(e, await mine(), 'Anda');
          await needFree(e, me.sid, 'Anda');
          await needRoom(e);
          await tx`insert into t_entries (event_id, p1) values (${e.id}, ${me.sid})`;
          await dropOther(e, [me.sid]);
          return ok();
        }
        case 'leave': {
          const e = await lockEvent(uuid(b.event, 'Kategori'));
          needOpen(e);
          const x = await entryOf(e.id, me.sid);
          if (!x) return ok();
          await tx`delete from t_entries where id = ${x.id}`;
          return ok();
        }
        case 'invite': {
          const e = await lockEvent(uuid(b.event, 'Kategori'));
          needOpen(e);
          if (e.kind === 'single') throw new HttpError(400, 'Perseorangan tidak memerlukan rakan.');
          const to = uuid(b.to, 'Rakan');
          if (to === me.sid) throw new HttpError(400, 'Pilih rakan sekelas yang lain.');
          if (await entryOf(e.id, me.sid)) throw new HttpError(409, 'Anda sudah ada pasangan dalam kategori ini.');
          const toP = await nameOf(to), toName = toP.nama, meP = await mine();
          if (await entryOf(e.id, to)) throw new HttpError(409, `${toName} sudah ada pasangan dalam kategori ${catLabel(e.kind, e.gender)}.`);
          needSex(e, meP, 'Anda'); needSex(e, toP, toName);
          await needFree(e, me.sid, 'Anda');
          await needFree(e, to, toName);
          if (e.kind === 'mixed' && !mixedOk(meP.nama, toP.nama, meP.sex, toP.sex)) throw new HttpError(400, 'Campuran mesti seorang lelaki dan seorang perempuan.');
          const [rev] = await tx`select id from t_requests where event_id = ${e.id} and from_id = ${to} and to_id = ${me.sid} and status = 'pending'`;
          if (rev) throw new HttpError(409, `${toName} sudah menjemput anda. Terima jemputannya di bahagian "Jemputan untuk anda".`);
          try {
            await tx`insert into t_requests (event_id, from_id, to_id) values (${e.id}, ${me.sid}, ${to})`;
          } catch (err) {
            if (isUnique(err)) throw new HttpError(409, 'Anda masih ada jemputan yang belum dijawab dalam kategori ini. Batalkan dahulu untuk menjemput orang lain.');
            throw err;
          }
          return ok();
        }
        case 'cancel': {
          await tx`update t_requests set status = 'cancelled', responded_at = now()
            where id = ${uuid(b.request, 'Jemputan')} and from_id = ${me.sid} and status = 'pending'`;
          return ok();
        }
        case 'respond': {
          const [r] = await tx<{ id: string; event_id: string; from_id: string; to_id: string; status: string }[]>`
            select id, event_id, from_id, to_id, status from t_requests where id = ${uuid(b.request, 'Jemputan')} and to_id = ${me.sid}`;
          if (!r || r.status !== 'pending') throw new HttpError(404, 'Jemputan ini sudah tiada atau telah dibatalkan.');
          const e = await lockEvent(r.event_id);
          needOpen(e);
          if (!b.accept) {
            await tx`update t_requests set status = 'rejected', responded_at = now() where id = ${r.id}`;
            return ok();
          }
          if (await entryOf(e.id, me.sid)) throw new HttpError(409, 'Anda sudah ada pasangan dalam kategori ini.');
          if (await entryOf(e.id, r.from_id)) {
            await tx`update t_requests set status = 'cancelled', responded_at = now() where id = ${r.id}`;
            return ok({ note: 'Rakan ini sudah berpasangan dengan orang lain.' });
          }
          await needFree(e, me.sid, 'Anda');
          const fn = await nameOf(r.from_id), meP = await mine();
          needSex(e, meP, 'Anda'); needSex(e, fn, fn.nama);
          if (e.kind === 'mixed' && !mixedOk(meP.nama, fn.nama, meP.sex, fn.sex)) throw new HttpError(400, 'Campuran mesti seorang lelaki dan seorang perempuan.');
          await needFree(e, r.from_id, fn?.nama || 'Rakan anda');
          await needRoom(e);
          await tx`insert into t_entries (event_id, p1, p2) values (${e.id}, ${r.from_id}, ${me.sid})`;
          await dropOther(e, [r.from_id, me.sid]);
          await tx`update t_requests set status = 'accepted', responded_at = now() where id = ${r.id}`;
          await tx`update t_requests set status = 'cancelled', responded_at = now() where event_id = ${e.id} and status = 'pending'
            and (from_id in (${r.from_id}, ${me.sid}) or to_id in (${r.from_id}, ${me.sid}))`;
          return ok();
        }
        case 'draw': {
          const e = await lockEvent(uuid(b.event, 'Kategori'));
          if (e.status !== 'undi') throw new HttpError(403, 'Undian belum dibuka oleh pensyarah.');
          const x = await entryOf(e.id, me.sid);
          if (!x) throw new HttpError(404, 'Anda tidak menyertai kategori ini.');
          if (x.slot) return ok({ slot: x.slot, already: true });
          if (!e.pool.length) throw new HttpError(409, 'Tiada petak undian berbaki. Maklumkan kepada pensyarah.');
          const { slot, rest } = pickRandom(e.pool);
          await tx`update t_entries set slot = ${slot}, drawn_at = now() where id = ${x.id}`;
          await tx`update t_events set pool = ${rest}::text[] where id = ${e.id}`;
          return ok({ slot });
        }
        case 'score': case 'decline': {
          const [m] = await tx<{ id: string; tid: string; status: string; umpire: string | null; term_id: number }[]>`
            select m.id, t.id as tid, m.status, m.umpire, t.term_id from t_matches m join t_events e on e.id = m.event_id
            join tournaments t on t.id = e.tournament_id where m.id = ${uuid(b.match, 'Perlawanan')}`;
          if (!m || m.term_id !== me.tid) throw new HttpError(404, 'Perlawanan tidak ditemui.');
          await tx`select id from tournaments where id = ${m.tid} for update`;
          const [cur] = await tx<{ status: string; umpire: string | null }[]>`select status, umpire from t_matches where id = ${m.id}`;
          if (cur.umpire !== me.sid) throw new HttpError(403, 'Anda bukan umpire perlawanan ini.');
          if (cur.status !== 'main') throw new HttpError(409, 'Perlawanan ini tidak lagi berlangsung (mungkin sudah direkod).');
          const c = { tid: m.tid, termId: me.tid };
          if (b.action === 'decline') { await reassignUmpire(tx, c, m.id, me.sid); return ok(); }
          const r = checkSets(b.sets);
          if ('error' in r) throw new HttpError(400, r.error);
          await finish(tx, c, m.id, r.win, r.sets, 'umpire');
          return ok();
        }
        default:
          throw new HttpError(400, 'Tindakan tidak dikenali');
      }
    });
  });
}
