import Link from 'next/link';
import { db } from '@/lib/db';
import { getSession } from '@/lib/session';
import { studentTerm } from '@/lib/term';
import { getInvites, getTours } from '@/lib/tournament';
import TourStudent from './TourStudent';

export const dynamic = 'force-dynamic';

export default async function TournamentPage() {
  const s = (await getSession())!;
  if (s.role !== 'student') return null;
  const t = await studentTerm(s.sid);
  if (!t?.is_active) return null;
  let tours: Awaited<ReturnType<typeof getTours>> = [], inv = { incoming: [], outgoing: [] } as Awaited<ReturnType<typeof getInvites>>;
  try { [tours, inv] = await Promise.all([getTours(t.id, true), getInvites(s.sid)]); } catch { /* jadual belum wujud */ }
  const mates = await db()<{ id: string; nama: string; kumpulan: string }[]>`select id, nama, kumpulan from students
    where term_id = ${t.id} and id <> ${s.sid} order by nama`;
  return (
    <>
      <Link className="back" href="/pelajar">← Laman utama</Link>
      <div className="wkhead"><span className="chip">Pertandingan dalaman</span><h1>Sertai Pertandingan</h1></div>
      {!tours.length
        ? <div className="card"><p style={{ margin: 0 }}>Tiada pertandingan dibuka buat masa ini. Pensyarah akan memaklumkan bila pendaftaran dibuka.</p></div>
        : tours.map(x => <TourStudent key={x.id} tour={x} me={{ id: s.sid, nama: s.nama }} mates={[...mates]} invites={inv} />)}
    </>
  );
}
