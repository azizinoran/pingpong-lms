import Link from 'next/link';
import { getAllData } from '@/lib/data';
import { adminTerm } from '@/lib/term';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const d = await getAllData((await adminTerm()).id);
  const N = d.students.length;
  const started = d.students.filter(s => s.registered);
  const never = d.students.filter(s => !s.registered);
  const totalMin = Math.round(d.progress.reduce((t, p) => t + p.seconds, 0) / 60);
  const avgAll = d.attempts.length ? Math.round(d.attempts.reduce((t, a) => t + a.pct, 0) / d.attempts.length) : null;

  const perWeek = d.weeks.map(w => {
    const at = d.attempts.filter(a => a.week === w.n);
    return {
      n: w.n, title: w.title,
      done: N ? Math.round((at.length / N) * 100) : 0, count: at.length,
      avg: at.length ? Math.round(at.reduce((t, a) => t + a.pct, 0) / at.length) : null
    };
  });

  const buckets = [['0–39', 0, 39], ['40–49', 40, 49], ['50–59', 50, 59], ['60–69', 60, 69], ['70–79', 70, 79], ['80–100', 80, 100]] as const;
  const hist = buckets.map(([l, a, b]) => ({ l, n: d.attempts.filter(x => x.pct >= a && x.pct <= b).length }));
  const histMax = Math.max(1, ...hist.map(h => h.n));

  const byStudent = d.students.map(s => {
    const at = d.attempts.filter(a => a.student_id === s.id);
    return { s, n: at.length, avg: at.length ? Math.round(at.reduce((t, a) => t + a.pct, 0) / at.length) : null };
  });
  const lowScore = byStudent.filter(x => x.avg !== null && x.avg < 50).sort((a, b) => (a.avg! - b.avg!)).slice(0, 8);
  const maxDone = Math.max(0, ...byStudent.map(x => x.n));
  const behind = byStudent.filter(x => x.s.registered && x.n <= maxDone - 2).sort((a, b) => a.n - b.n).slice(0, 8);

  const groups = [...new Set(d.students.map(s => s.kumpulan || '—'))].sort();
  const groupStats = groups.map(g => {
    const ids = new Set(d.students.filter(s => (s.kumpulan || '—') === g).map(s => s.id));
    const at = d.attempts.filter(a => ids.has(a.student_id));
    return { g, size: ids.size, done: ids.size ? Math.round((at.length / (ids.size * d.weeks.length)) * 100) : 0 };
  });

  if (!N) {
    return (
      <div className="card">
        <h1 style={{ fontSize: 36 }}>Belum ada pelajar</h1>
        <p>Import senarai pelajar dahulu. Selepas itu pelajar mendaftar sendiri dengan no. matrik dan kata laluan masing-masing.</p>
        <Link className="btn" href="/pensyarah/pelajar">Import pelajar</Link>
      </div>
    );
  }

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>{started.length} daripada {N} pelajar sudah mendaftar</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>Data terkini · {new Date().toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' })}</p>
        </div>
        <a className="btn ghost" href="/api/admin/export">Muat turun CSV</a>
      </div>

      <div className="kpis">
        <div className="kpi"><span className="num">{N}</span><small>pelajar berdaftar</small></div>
        <div className="kpi"><span className="num">{never.length}</span><small>belum mendaftar akaun</small></div>
        <div className="kpi"><span className="num">{d.attempts.length}</span><small>kuiz dijawab (daripada {N * d.weeks.length})</small></div>
        <div className="kpi"><span className="num">{avgAll === null ? '–' : avgAll + '%'}</span><small>purata markah kuiz</small></div>
        <div className="kpi"><span className="num">{Math.round(totalMin / 60)}</span><small>jam video ditonton</small></div>
      </div>

      <div className="grid2">
        <section className="card">
          <h2>Kadar siap kuiz setiap minggu</h2>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Lajur: % pelajar yang sudah menjawab. Titik oren: purata markah minggu itu.</p>
          <div className="cols" role="img" aria-label="Carta kadar siap kuiz dan purata markah setiap minggu">
            {perWeek.map(w => (
              <div className="c" key={w.n} title={`M${w.n} ${w.title}: ${w.count}/${N} siap, purata ${w.avg ?? '–'}%`}>
                <span>{w.done ? w.done + '%' : ''}</span>
                <i style={{ height: w.done + '%' }} />
                {w.avg !== null && <b className="dot" style={{ bottom: w.avg + '%' }} />}
                <em><span className="hide-sm">M</span>{w.n}</em>
              </div>
            ))}
          </div>
          <div className="legend"><span><b style={{ background: 'var(--table)' }} />% pelajar siap kuiz</span><span><b style={{ background: 'var(--ball)', borderRadius: '50%' }} />purata markah</span></div>
        </section>

        <section className="card">
          <h2>Taburan markah</h2>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Semua {d.attempts.length} kuiz yang telah dijawab</p>
          <div className="hbars">
            {hist.map(h => (
              <div className="r" key={h.l}><span>{h.l}%</span><div className="bar"><i style={{ width: (h.n / histMax) * 100 + '%', background: h.l === '0–39' || h.l === '40–49' ? 'var(--bad)' : 'var(--table)' }} /></div><b>{h.n}</b></div>
            ))}
          </div>
          {groups.length > 1 && (<>
            <h2 style={{ marginTop: 22 }}>Ikut kumpulan</h2>
            <div className="hbars">
              {groupStats.map(g => (
                <div className="r" key={g.g}><span title={g.g}>{g.g}</span><div className="bar"><i style={{ width: g.done + '%' }} /></div><b>{g.done}%</b></div>
              ))}
            </div>
            <p className="muted" style={{ fontSize: 13 }}>% kuiz yang telah dijawab daripada semua kuiz kumpulan itu.</p>
          </>)}
        </section>
      </div>

      <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
        <section className="card">
          <h2>Belum mendaftar ({never.length})</h2>
          {never.length ? <ul className="list">{never.slice(0, 10).map(s => <li key={s.id}><span>{s.nama}</span><span className="muted">{s.matrik}</span></li>)}</ul>
            : <p className="okmsg">Semua pelajar sudah mendaftar.</p>}
          {never.length > 10 && <p className="muted" style={{ fontSize: 14 }}>+{never.length - 10} lagi di tab Pelajar</p>}
        </section>
        <section className="card">
          <h2>Ketinggalan 2+ minggu</h2>
          {behind.length ? <ul className="list">{behind.map(x => <li key={x.s.id}><span>{x.s.nama}</span><span className="muted">{x.n} kuiz</span></li>)}</ul>
            : <p className="muted">Tiada pelajar yang jauh ketinggalan.</p>}
        </section>
        <section className="card">
          <h2>Purata bawah 50%</h2>
          {lowScore.length ? <ul className="list">{lowScore.map(x => <li key={x.s.id}><span>{x.s.nama}</span><span className="err" style={{ minHeight: 0 }}>{x.avg}%</span></li>)}</ul>
            : <p className="muted">Tiada pelajar dengan purata bawah 50%.</p>}
        </section>
      </div>
    </>
  );
}
