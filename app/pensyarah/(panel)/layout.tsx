import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import Brand from '@/components/Brand';
import LogoutButton from '@/components/LogoutButton';
import Tabs from './Tabs';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if ((await getSession())?.role !== 'admin') redirect('/pensyarah/login');
  return (
    <>
      <header className="top">
        <div className="wrap topin">
          <Brand href="/pensyarah" />
          <div className="who"><span>Pensyarah</span><LogoutButton to="/pensyarah/login" /></div>
        </div>
        <div className="wrap"><Tabs /></div>
      </header>
      <main className="wrap main">{children}</main>
    </>
  );
}
