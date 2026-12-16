import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import Brand from '@/components/Brand';
import LogoutButton from '@/components/LogoutButton';
import { studentTerm } from '@/lib/term';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (s?.role !== 'student') redirect('/');
  const t = await studentTerm(s.sid);
  return (
    <>
      <header className="top"><div className="wrap topin">
        <Brand href="/pelajar" />
        <div className="who"><span>{s.nama} · {s.matrik}</span><LogoutButton /></div>
      </div></header>
      <main className="wrap main">{t?.is_active ? children : (
        <div className="card" style={{ maxWidth: 560, margin: '6vh auto' }}>
          <h1 style={{ fontSize: 30 }}>Sesi pengajian telah tamat</h1>
          <p>{t ? `${t.name} telah tamat.` : 'Akaun ini tidak lagi wujud.'} Hanya pelajar sesi semasa boleh menggunakan LMS ini. Hubungi pensyarah jika anda rasa ini satu kesilapan.</p>
          <LogoutButton />
        </div>
      )}</main>
    </>
  );
}
