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
  if (!tours) return <div className="card" style={{ marginTop: 24 }}><h2>Belum sedia</h2><p>Jadual pertandingan belum wujud. Jalankan db/migrate-07-pertandingan.sql dan db/migrate-08-kategori-jantina.sql (ikut turutan) dalam Neon SQL Editor, kemudian muat semula halaman ini.</p></div>;
  const names = await db()<{ nama: string; sex: string | null }[]>`select nama, to_jsonb(students.*)->>'sex' as sex from students where term_id = ${t.id}`;
  const counts = { L: 0, P: 0, u: 0 };
  names.forEach(n => { const g = sexOf(n.nama, n.sex); if (g) counts[g]++; else counts.u++; });
  return <TourAdmin tours={tours} termName={t.name} counts={counts} />;
}
