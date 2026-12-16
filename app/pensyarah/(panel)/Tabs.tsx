'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const T = [['/pensyarah', 'Ringkasan'], ['/pensyarah/markah', 'Markah'], ['/pensyarah/tunjuk-cara', 'Tunjuk Cara'], ['/pensyarah/mini-projek', 'Mini Projek'], ['/pensyarah/pertandingan', 'Anjurkan Pertandingan'], ['/pensyarah/pelajar', 'Pelajar'], ['/pensyarah/kandungan', 'Kandungan & tetapan'], ['/pensyarah/sesi', 'Sesi Pengajian']];

export default function Tabs() {
  const p = usePathname();
  return (
    <nav className="tabs noprint" aria-label="Menu pensyarah">
      {T.map(([href, label]) => {
        const on = href === '/pensyarah' ? p === href : p.startsWith(href);
        return <Link key={href} href={href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
