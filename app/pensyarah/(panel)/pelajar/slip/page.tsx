import Link from 'next/link';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import PrintButton from './PrintButton';

export const dynamic = 'force-dynamic';

export default async function Slips({ searchParams }: { searchParams: Promise<{ kumpulan?: string }> }) {
  const { kumpulan } = await searchParams;
  const host = (await headers()).get('host') || '';
  const sql = db();
  type R = { nama: string; matrik: string; kumpulan: string; pin: string };
  const list = kumpulan
    ? await sql<R[]>`select nama, matrik, kumpulan, pin from students where kumpulan = ${kumpulan} order by nama`
    : await sql<R[]>`select nama, matrik, kumpulan, pin from students order by kumpulan, nama`;
  return (
    <>
      <div className="pagehead noprint">
        <div><Link className="back" href="/pensyarah/pelajar">← Pelajar</Link><h1>Slip PIN{kumpulan ? ` · ${kumpulan}` : ''} ({list.length})</h1></div>
        <PrintButton />
      </div>
      <div className="slips">
        {list.map(s => (
          <div className="slip" key={s.matrik}>
            <div style={{ fontWeight: 600 }}>{s.nama}</div>
            <div style={{ fontSize: 14 }}>Matrik: <b>{s.matrik}</b>{s.kumpulan ? ` · ${s.kumpulan}` : ''}</div>
            <div style={{ fontSize: 13, marginTop: 6 }}>PIN log masuk LMS Pingpong:</div>
            <div className="pin">{s.pin}</div>
            <div style={{ fontSize: 12 }}>{host}</div>
          </div>
        ))}
      </div>
    </>
  );
}
