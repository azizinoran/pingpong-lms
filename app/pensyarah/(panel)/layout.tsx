import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import Brand from '@/components/Brand';
import LogoutButton from '@/components/LogoutButton';
import Link from 'next/link';
import Tabs from './Tabs';
import TermPicker from './TermPicker';
import { adminTerm, getTerms } from '@/lib/term';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if ((await getSession())?.role !== 'admin') redirect('/pensyarah/login');
  const [terms, t] = await Promise.all([getTerms(), adminTerm()]);
  return (
    <>
      <header className="top">
        <div className="wrap topin">
          <Brand href="/pensyarah" />
          <div className="who"><TermPicker terms={terms} current={t.id} /><span>Pensyarah</span><LogoutButton to="/pensyarah/login" /></div>
        </div>
        <div className="wrap"><Tabs /></div>
      </header>
      <main className="wrap main">
        {!t.is_active && (
          <div className={'termbar noprint' + (t.locked ? ' locked' : '')} role="status">
            <span>Anda sedang melihat <b>{t.name}</b> (bukan sesi aktif){t.locked ? ' · 🔒 dikunci: markah dan kandungan tidak boleh diubah.' : ' · tidak dikunci: perubahan dibenarkan.'}</span>
            <Link className="btn ghost sm" href="/pensyarah/sesi">{t.locked ? 'Buka kunci' : 'Urus sesi'}</Link>
          </div>
        )}
        {children}
      </main>
    </>
  );
}
