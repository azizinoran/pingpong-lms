import Link from 'next/link';
import { db } from '@/lib/db';
import { getSession } from '@/lib/session';
import { studentTerm } from '@/lib/term';
import { getInvites, getTours } from '@/lib/tournament';
import TourStudent from './TourStudent';
import { isTest } from '@/lib/tourney';

export const dynamic = 'force-dynamic';

export default async function TournamentPage() {
  const s = (await getSession())!;
  if (s.role !== 'student') return null;
  const t = await studentTerm(s.sid);
  if (!t?.is_active) return null;
  let tours: Awaited<ReturnType<typeof getTours>> = [], inv = { incoming: [], outgoing: [] } as Awaited<ReturnType<typeof getInvites>>;
  try { [tours, inv] = await Promise.all([getTours(t.id, true), getInvites(s.sid)]); } catch { /* jadual belum wujud */ }
  const all = await db()<{ id: string; nama: string; matrik: string; kumpulan: string; sex: 'L' | 'P' | null }[]>`select id, nama, matrik, kumpulan, to_jsonb(students.*)->>'sex' as sex
    from students where term_id = ${t.id} order by nama`;
  // akaun ujian hanya nampak akaun ujian; pelajar sebenar tidak nampak akaun ujian
  const mates = all.filter(m => m.id !== s.sid && isTest(m.matrik) === isTest(s.matrik)).map(({ matrik: _m, ...x }) => x), meSex = all.find(m => m.id === s.sid)?.sex || null;
  return (
    <>
      <Link className="back" href="/pelajar">← Laman utama</Link>
      <div className="wkhead"><span className="chip">Pertandingan dalaman</span><h1>Sertai Pertandingan</h1></div>
      {!tours.length
        ? <div className="card"><p style={{ margin: 0 }}>Tiada pertandingan dibuka buat masa ini. Pensyarah akan memaklumkan bila pendaftaran dibuka.</p></div>
        : tours.map(x => <TourStudent key={x.id} tour={x} me={{ id: s.sid, nama: s.nama, sex: meSex }} mates={[...mates]} invites={inv} />)}
    </>
  );
}
