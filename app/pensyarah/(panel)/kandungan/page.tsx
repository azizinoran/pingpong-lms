import Link from 'next/link';
import { db } from '@/lib/db';
import { getSettings, getWeeks } from '@/lib/data';
import { requiredSeconds } from '@/lib/coverage';
import SettingsForm from './SettingsForm';
import { adminTerm } from '@/lib/term';

export const dynamic = 'force-dynamic';

export default async function ContentHome() {
  const T = (await adminTerm()).id;
  const [weeks, settings, vids, qs] = await Promise.all([
    getWeeks(T), getSettings(T),
    db()<{ week: number; duration_sec: number }[]>`select week, duration_sec from videos where term_id = ${T}`,
    db()<{ week: number; active: boolean }[]>`select week, active from questions where term_id = ${T}`
  ]);
  const V = [...vids], Q = [...qs];
  return (
    <>
      <div className="pagehead"><div><h1>Kandungan & tetapan</h1><p className="muted" style={{ margin: '6px 0 0' }}>Ubah video YouTube, soalan kuiz dan peraturan tontonan. Perubahan terus berkuat kuasa.</p></div></div>
      <div className="grid2">
        <section className="card scroll" style={{ padding: 8 }}>
          <table>
            <thead><tr><th>Minggu</th><th>Tajuk</th><th className="c">Video</th><th className="c">Jumlah minit</th><th className="c">Syarat tonton</th><th className="c">Soalan aktif</th><th className="c">Kuiz</th><th>Dibuka</th><th></th></tr></thead>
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
                    <td className="c">{mins}</td>
                    <td className="c"><b>{requiredSeconds(v, settings.watch_percent) / 60} min</b></td>
                    <td className="c">{w.quiz_from.length === 1 && w.quiz_from[0] === w.n ? qa : <span className="muted" title={'Soalan diambil secara rawak dari minggu ' + w.quiz_from.join(', ')}>dari M{w.quiz_from[0]}–M{w.quiz_from[w.quiz_from.length - 1]}</span>}</td>
                    <td className="c">{w.quiz_count} soalan · {w.quiz_minutes} min</td>
                    <td>{w.opens_at || '—'}</td>
                    <td><Link className="btn ghost sm" href={`/pensyarah/kandungan/${w.n}`}>Ubah</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 13, padding: '0 8px' }}>Syarat tonton = {settings.watch_percent}% daripada jumlah minit video, dibundarkan ke bawah. Ia dikira semula secara automatik bila video ditambah atau dibuang.</p>
        </section>
        <section className="card"><h2>Tetapan tontonan</h2><SettingsForm s={settings} /></section>
      </div>
    </>
  );
}
