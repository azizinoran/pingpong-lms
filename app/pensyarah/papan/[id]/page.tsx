import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { adminTerm } from '@/lib/term';
import { getTours } from '@/lib/tournament';
import AutoRefresh from '@/components/AutoRefresh';
import { QueueList, TableBoard } from '@/components/MatchViews';

export const dynamic = 'force-dynamic';

/** Papan perlawanan skrin penuh untuk dipaparkan di TV / projektor. */
export default async function Board({ params }: { params: Promise<{ id: string }> }) {
  if ((await getSession())?.role !== 'admin') redirect('/pensyarah/login');
  const { id } = await params;
  const term = await adminTerm();
  const t = (await getTours(term.id)).find(x => x.id === id);
  if (!t) notFound();
  return (
    <main className="boardpage">
      <AutoRefresh ms={10000} />
      <header><h1>🏓 {t.name}</h1><span>{new Date().toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' })} · dikemas kini setiap 10 saat</span></header>
      {t.status === 'main' ? <>
        <TableBoard t={t} big />
        <h2>Bersedia — giliran seterusnya</h2>
        <QueueList t={t} limit={8} />
      </> : <p style={{ fontSize: 28 }}>Perlawanan belum bermula atau sudah tamat.</p>}
    </main>
  );
}
