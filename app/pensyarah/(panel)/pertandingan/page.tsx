import { adminTerm } from '@/lib/term';
import { getTours } from '@/lib/tournament';
import TourAdmin from './TourAdmin';
import { db } from '@/lib/db';
import { sexOf } from '@/lib/tourney';

export const dynamic = 'force-dynamic';

export default async function TournamentAdminPage() {
  const t = await adminTerm();
  let tours: Awaited<ReturnType<typeof getTours>> | null = null;
  try { tours = await getTours(t.id); } catch { tours = null; }
  if (!tours) return <div className="card" style={{ marginTop: 24 }}><h2>Belum sedia</h2><p>Jadual pertandingan belum wujud. Jalankan db/migrate-07-pertandingan.sql hingga db/migrate-10-perlawanan.sql (ikut turutan) dalam Neon SQL Editor, kemudian muat semula halaman ini.</p></div>;
  const names = await db()<{ id: string; nama: string; kumpulan: string; sex: string | null }[]>`select id, nama, kumpulan, to_jsonb(students.*)->>'sex' as sex from students where term_id = ${t.id} order by nama`;
  const counts = { L: 0, P: 0, u: 0 };
  names.forEach(n => { const g = sexOf(n.nama, n.sex); if (g) counts[g]++; else counts.u++; });
  return <TourAdmin tours={tours} termName={t.name} counts={counts} students={names.map(n => ({ id: n.id, nama: n.nama, kumpulan: n.kumpulan }))} />;
}
