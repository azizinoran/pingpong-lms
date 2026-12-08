import Link from 'next/link';
import { db, must } from '@/lib/db';
import { getSettings, getWeeks } from '@/lib/data';
import SettingsForm from './SettingsForm';

export const dynamic = 'force-dynamic';

export default async function ContentHome() {
  const [weeks, settings, vids, qs] = await Promise.all([
    getWeeks(), getSettings(),
    db().from('videos').select('week,duration_sec'),
    db().from('questions').select('week,active')
  ]);
  const V = must(vids) as { week: number; duration_sec: number }[];
  const Q = must(qs) as { week: number; active: boolean }[];
  return (
    <>
      <div className="pagehead"><div><h1>Kandungan & tetapan</h1><p className="muted" style={{ margin: '6px 0 0' }}>Ubah video YouTube, soalan kuiz dan peraturan tontonan. Perubahan terus berkuat kuasa.</p></div></div>
      <div className="grid2">
        <section className="card scroll" style={{ padding: 8 }}>
          <table>
            <thead><tr><th>Minggu</th><th>Tajuk</th><th className="c">Video</th><th className="c">Jumlah minit</th><th className="c">Soalan aktif</th><th className="c">Kuiz</th><th>Dibuka</th><th></th></tr></thead>
            <tbody>
              {weeks.map(w => {
                const v = V.filter(x => x.week === w.n);
                const mins = Math.round(v.reduce((t, x) => t + x.duration_sec, 0) / 60);
                const qa = Q.filter(x => x.week === w.n && x.active).length;
                return (
                  <tr key={w.n}>
                    <td className="c"><b>{w.n}</b></td>
                    <td style={{ whiteSpace: 'normal', minWidth: 180 }}>{w.title}</td>
                    <td className="c">{v.length}</td>
                    <td className={'c ' + (mins < settings.min_minutes ? 'fail' : '')} title={mins < settings.min_minutes ? 'Kurang daripada syarat minit; pelajar perlu ulang tonton' : ''}>{mins}</td>
                    <td className="c">{qa}</td>
                    <td className="c">{w.quiz_count} soalan · {w.quiz_minutes} min</td>
                    <td>{w.opens_at || '—'}</td>
                    <td><Link className="btn ghost sm" href={`/pensyarah/kandungan/${w.n}`}>Ubah</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 13, padding: '0 8px' }}>Minit merah: jumlah video kurang daripada syarat tontonan, jadi pelajar perlu ulang tonton untuk cukupkan masa.</p>
        </section>
        <section className="card"><h2>Tetapan tontonan</h2><SettingsForm s={settings} /></section>
      </div>
    </>
  );
}
