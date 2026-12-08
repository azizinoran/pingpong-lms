import Link from 'next/link';
import { getSession } from '@/lib/session';
import { getSettings, getStudentState, getVideos, getWeeks, unlocked } from '@/lib/data';
import { requirement } from '@/lib/coverage';
import Court from '@/components/Court';

export const dynamic = 'force-dynamic';

export default async function StudentHome() {
  const s = (await getSession())!;
  if (s.role !== 'student') return null;
  const [weeks, settings, state, videos] = await Promise.all([getWeeks(), getSettings(), getStudentState(s.sid), getVideos()]);
  const totalS = Object.values(state.progress).reduce((t, p) => t + p.seconds, 0);
  const done = Object.values(state.attempts);
  const avg = done.length ? Math.round(done.reduce((t, a) => t + a.pct, 0) / done.length) : null;
  const next = weeks.find(w => !state.attempts[w.n]);
  const first = s.nama.split(' ')[0];

  return (
    <>
      <section className="hero">
        <div>
          <h1>Hai {first}, {next ? `teruskan Minggu ${next.n}` : 'semua minggu selesai!'}</h1>
          <p>Tonton sekurang-kurangnya {settings.watch_percent}% daripada jumlah masa video setiap minggu. Kuiz akan terbuka bila syarat tontonan dipenuhi.</p>
          <div className="stats">
            <div><span className="num">{Math.floor(totalS / 60)}</span><small>minit ditonton</small></div>
            <div><span className="num">{done.length}/{weeks.length}</span><small>kuiz selesai</small></div>
            <div><span className="num">{avg === null ? '–' : avg + '%'}</span><small>purata markah</small></div>
          </div>
          {next && unlocked(next, state.attempts, settings).ok && (
            <Link className="btn" style={{ marginTop: 22 }} href={`/pelajar/minggu/${next.n}`}>Sambung Minggu {next.n}</Link>
          )}
        </div>
        <div><Court /></div>
      </section>

      <div className="weeks">
        {weeks.map(w => {
          const u = unlocked(w, state.attempts, settings);
          const a = state.attempts[w.n];
          const p = state.progress[w.n];
          const r = requirement(p, videos.filter(v => v.week === w.n), settings);
          const pct = Math.min(100, Math.round((r.secs / r.need) * 100));
          const chip = a ? <span className="chip ok">Selesai · {a.pct}%</span>
            : !u.ok ? <span className="chip">🔒 {u.why}</span>
            : r.ok ? <span className="chip go">Kuiz sedia</span>
            : <span className="chip">{Math.floor(r.secs / 60)}/{r.need / 60} min</span>;
          const nv = videos.filter(v => v.week === w.n).length;
          return (
            <Link key={w.n} className={'wk' + (u.ok ? '' : ' locked')} href={`/pelajar/minggu/${w.n}`} aria-disabled={!u.ok} tabIndex={u.ok ? 0 : -1}>
              <div className="row"><span className="num">{String(w.n).padStart(2, '0')}</span>{chip}</div>
              <h3>{w.title}</h3>
              <div className="muted" style={{ fontSize: 14 }}>{nv} video · {w.quiz_count} soalan</div>
              <div className="bar"><i style={{ width: (a ? 100 : pct) + '%' }} /></div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
