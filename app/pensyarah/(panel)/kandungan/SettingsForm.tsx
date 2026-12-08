'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import type { Settings } from '@/lib/coverage';

export default function SettingsForm({ s }: { s: Settings }) {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  return (
    <form className="edit" style={{ marginTop: 12 }} onSubmit={async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      try {
        await post('/api/admin/content', {
          action: 'saveSettings', watch_percent: f.get('wp'), coverage: Number(f.get('cov')) / 100,
          sequential: f.get('seq') === 'on', check_minutes: f.get('chk'), max_attempts: f.get('tries')
        });
        setMsg('Tetapan disimpan.'); router.refresh();
      } catch (x) { setMsg((x as Error).message); }
    }}>
      <label className="f">Masa tonton minimum sebelum kuiz dibuka (% daripada jumlah masa video minggu itu)<input name="wp" type="number" min={10} max={100} defaultValue={s.watch_percent} /></label>
      <label className="f">Peratus setiap video mesti ditonton (%)<input name="cov" type="number" min={0} max={100} defaultValue={Math.round(s.coverage * 100)} /></label>
      <label className="f">Bilangan cubaan kuiz bagi setiap minggu (markah tertinggi dikira)<input name="tries" type="number" min={1} max={10} defaultValue={s.max_attempts} /></label>
      <label className="f">Tanya &quot;Masih menonton?&quot; selepas (minit)<input name="chk" type="number" min={1} max={120} defaultValue={s.check_minutes} /></label>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input name="seq" type="checkbox" defaultChecked={s.sequential} style={{ width: 20, minHeight: 20 }} />Minggu seterusnya dibuka hanya selepas kuiz minggu sebelumnya dijawab</label>
      <button className="btn">Simpan tetapan</button>
      <p className="okmsg" role="status">{msg}</p>
    </form>
  );
}
