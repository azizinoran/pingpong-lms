import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import Brand from '@/components/Brand';
import LogoutButton from '@/components/LogoutButton';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (s?.role !== 'student') redirect('/');
  return (
    <>
      <header className="top"><div className="wrap topin">
        <Brand href="/pelajar" />
        <div className="who"><span>{s.nama} · {s.matrik}</span><LogoutButton /></div>
      </div></header>
      <main className="wrap main">{children}</main>
    </>
  );
}
