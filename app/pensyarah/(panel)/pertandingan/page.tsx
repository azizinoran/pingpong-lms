import { adminTerm } from '@/lib/term';
import { getTours } from '@/lib/tournament';
import TourAdmin from './TourAdmin';

export const dynamic = 'force-dynamic';

export default async function TournamentAdminPage() {
  const t = await adminTerm();
  let tours: Awaited<ReturnType<typeof getTours>> | null = null;
  try { tours = await getTours(t.id); } catch { tours = null; }
  if (!tours) return <div className="card" style={{ marginTop: 24 }}><h2>Belum sedia</h2><p>Jadual pertandingan belum wujud. Jalankan db/migrate-07-pertandingan.sql sekali dalam Neon SQL Editor, kemudian muat semula halaman ini.</p></div>;
  return <TourAdmin tours={tours} termName={t.name} />;
}
