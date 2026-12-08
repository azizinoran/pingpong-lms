import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import Brand from '@/components/Brand';
import Court from '@/components/Court';
import AdminLoginForm from './AdminLoginForm';

export const dynamic = 'force-dynamic';

export default async function AdminLogin() {
  if ((await getSession())?.role === 'admin') redirect('/pensyarah');
  return (
    <>
      <header className="top"><div className="wrap topin"><Brand /></div></header>
      <main className="wrap main"><div className="login"><div className="pic"><Court /></div><AdminLoginForm /></div></main>
    </>
  );
}
