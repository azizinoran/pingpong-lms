import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/session';
import Brand from '@/components/Brand';
import Court from '@/components/Court';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const s = await getSession();
  if (s?.role === 'student') redirect('/pelajar');
  if (s?.role === 'admin') redirect('/pensyarah');
  return (
    <>
      <header className="top"><div className="wrap topin"><Brand /><div className="who"><Link href="/pensyarah/login" style={{ color: '#fff', fontWeight: 600 }}>Pensyarah</Link></div></div></header>
      <main className="wrap main">
        <div className="login">
          <div className="pic"><Court /></div>
          <LoginForm />
        </div>
      </main>
    </>
  );
}
