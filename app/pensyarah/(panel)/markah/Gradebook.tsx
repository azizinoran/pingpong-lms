'use client';
import { useEffect, useMemo, useState } from 'react';

type W = { n: number; t: string };
type S = { id: string; nama: string; matrik: string; kumpulan: string };
type T = [string, number, number, number, number, number, string, number]; // sid, week, no, score, total, pct, at, dur
type Row = S & { best: Record<number, number>; n: Record<number, number>; done: number; avg: number | null; overall: number };

const cls = (p: number) => (p >= 80 ? 'g-a' : p >= 50 ? 'g-b' : 'g-c');
const dt = (s: string) => new Date(s).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Gradebook({ weeks, students, tries, video }: { weeks: W[]; students: S[]; tries: T[]; video: [string, string, number, number][] }) {
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState('');
  const [sort, setSort] = useState<'nama' | 'matrik' | 'tinggi' | 'rendah'>('nama');
  const [weight, setWeight] = useState('');
  const [sel, setSel] = useState<Row | null>(null);
  const W = weeks.length;
  const V = useMemo(() => { const m: Record<string, Record<string, [number, number]>> = {}; video.forEach(([a, s, t, mx]) => { (m[s] ||= {})[a] = [t, mx]; }); return m; }, [video]);
  const vcell = (sid: string, a: string) => V[sid]?.[a];
  useEffect(() => {
    if (!sel) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [sel]);
  const wt = Math.max(0, Math.min(100, Number(weight) || 0));

  const rows: Row[] = useMemo(() => students.map(s => {
    const mine = tries.filter(t => t[0] === s.id);
    const best: Record<number, number> = {}, n: Record<number, number> = {};
    mine.forEach(t => { best[t[1]] = Math.max(best[t[1]] ?? 0, t[5]); n[t[1]] = (n[t[1]] || 0) + 1; });
    const vals = Object.values(best);
    return {
      ...s, best, n, done: vals.length,
      avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
      overall: Math.round(vals.reduce((a, b) => a + b, 0) / (W || 1))
    };
  }), [students, tries, W]);

  const groups = [...new Set(students.map(s => s.kumpulan).filter(Boolean))].sort();
  const list = rows
    .filter(r => (!grp || r.kumpulan === grp) && (!q || (r.nama + ' ' + r.matrik).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => sort === 'tinggi' ? b.overall - a.overall : sort === 'rendah' ? a.overall - b.overall
      : sort === 'matrik' ? a.matrik.localeCompare(b.matrik) : a.nama.localeCompare(b.nama));

  const classAvg = (w: number) => { const v = list.map(r => r.best[w]).filter(x => x !== undefined); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const allOverall = list.length ? Math.round(list.reduce((t, r) => t + r.overall, 0) / list.length) : null;
  const answered = list.filter(r => r.avg !== null);
  const allAvg = answered.length ? Math.round(answered.reduce((t, r) => t + (r.avg || 0), 0) / answered.length) : null;

  function csv() {
    const head = ['Bil', 'Nama', 'Matrik', 'Kumpulan', ...weeks.map(w => `M${w.n} %`), 'Kuiz dijawab', 'Purata kuiz dijawab %', `Keseluruhan kuiz % (tidak jawab = 0)`, 'Tunjuk Cara', 'Mini Projek'];
    if (wt) head.push(`Markah kursus (/${wt})`);
    const body = list.map((r, i) => {
      const tc = vcell(r.id, 'tunjuk-cara'), mp = vcell(r.id, 'mini-projek');
      const a: (string | number)[] = [i + 1, r.nama, r.matrik, r.kumpulan, ...weeks.map(w => r.best[w.n] ?? ''), `${r.done}/${W}`, r.avg ?? '', r.overall,
        tc ? `${tc[0]}/${tc[1]}` : '', mp ? `${mp[0]}/${mp[1]}` : ''];
      if (wt) a.push(+(r.overall * wt / 100).toFixed(1));
      return a;
    });
    const txt = [head, ...body].map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const el = document.createElement('a');
    el.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv' }));
    el.download = `markah-pingpong${grp ? '-' + grp : ''}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(el); el.click(); el.remove();
  }

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Markah{grp ? ` · ${grp}` : ''}</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>Kuiz: markah tertinggi setiap minggu. Tunjuk Cara & Mini Projek: markah rubrik. Klik nama pelajar untuk lihat semua cubaan kuiz.</p>
        </div>
        <div className="tools noprint" style={{ margin: 0 }}>
          <button className="btn ghost" onClick={csv}>Muat turun CSV</button>
          <button className="btn ghost" onClick={() => window.print()}>Cetak</button>
        </div>
      </div>

      <div className="tools noprint">
        <label className="f">Cari<input value={q} onChange={e => setQ(e.target.value)} placeholder="Nama atau matrik" style={{ width: 220 }} /></label>
        {groups.length > 0 && <label className="f">Kumpulan<select value={grp} onChange={e => setGrp(e.target.value)} style={{ width: 150 }}><option value="">Semua</option>{groups.map(g => <option key={g}>{g}</option>)}</select></label>}
        <label className="f">Susun<select value={sort} onChange={e => setSort(e.target.value as typeof sort)} style={{ width: 190 }}>
          <option value="nama">Nama (A–Z)</option><option value="matrik">No. matrik</option>
          <option value="tinggi">Keseluruhan (tinggi → rendah)</option><option value="rendah">Keseluruhan (rendah → tinggi)</option></select></label>
        <label className="f" title="Contoh: kuiz LMS menyumbang 20% markah kursus">Pemberat ke markah kursus (%)<input value={weight} onChange={e => setWeight(e.target.value.replace(/[^\d.]/g, ''))} placeholder="cth: 20" inputMode="decimal" style={{ width: 120 }} /></label>
        <span className="muted" style={{ marginLeft: 'auto' }}>{list.length} pelajar · purata kuiz dijawab {allAvg ?? '–'}% · keseluruhan {allOverall ?? '–'}%</span>
      </div>

      <div className="card scroll gb" style={{ padding: 8 }}>
        <table>
          <thead>
            <tr>
              <th className="c">Bil</th><th>Nama</th><th>Matrik</th><th>Kumpulan</th>
              {weeks.map(w => <th key={w.n} className="c" title={w.t}>M{w.n}</th>)}
              <th className="c" title="Bilangan kuiz yang telah dijawab">Siap</th>
              <th className="c" title="Purata markah bagi kuiz yang telah dijawab sahaja">Purata</th>
              <th className="c" title={`Jumlah markah ÷ ${W} minggu (kuiz yang tidak dijawab dikira 0)`}>Keseluruhan</th>
              {wt > 0 && <th className="c">Kursus /{wt}</th>}
              <th className="c" title="Markah rubrik Tunjuk Cara">Tunjuk Cara</th>
              <th className="c" title="Markah rubrik Mini Projek">Mini Projek</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => (
              <tr key={r.id}>
                <td className="c muted">{i + 1}</td>
                <td><button className="linkbtn" onClick={() => setSel(r)}>{r.nama}</button></td>
                <td>{r.matrik}</td><td>{r.kumpulan}</td>
                {weeks.map(w => r.best[w.n] === undefined
                  ? <td key={w.n} className="c muted">–</td>
                  : <td key={w.n} className={'c ' + cls(r.best[w.n])} title={`${r.n[w.n]} cubaan`}>{r.best[w.n]}{r.n[w.n] > 1 && <sup>{r.n[w.n]}</sup>}</td>)}
                <td className="c">{r.done}/{W}</td>
                <td className="c">{r.avg === null ? '–' : r.avg + '%'}</td>
                <td className={'c strong ' + (r.done ? cls(r.overall) : '')}>{r.overall}%</td>
                {wt > 0 && <td className="c strong">{(r.overall * wt / 100).toFixed(1)}</td>}
                {(['tunjuk-cara', 'mini-projek'] as const).map(k => { const v = vcell(r.id, k); return v
                  ? <td key={k} className={'c strong ' + cls(Math.round(v[0] / v[1] * 100))}>{v[0]}<small className="muted">/{v[1]}</small></td>
                  : <td key={k} className="c muted">–</td>; })}
              </tr>
            ))}
            {!list.length && <tr><td colSpan={W + 10} className="muted">Tiada pelajar.</td></tr>}
          </tbody>
          {list.length > 0 && (
            <tfoot>
              <tr>
                <td></td><td colSpan={3}><b>Purata kelas</b></td>
                {weeks.map(w => { const a = classAvg(w.n); return <td key={w.n} className="c"><b>{a ?? '–'}</b></td>; })}
                <td></td><td></td><td className="c"><b>{allOverall}%</b></td>{wt > 0 && <td className="c"><b>{allOverall !== null ? (allOverall * wt / 100).toFixed(1) : ''}</b></td>}
                {(['tunjuk-cara', 'mini-projek'] as const).map(k => { const v = list.map(r => vcell(r.id, k)).filter(Boolean) as [number, number][];
                  return <td key={k} className="c"><b>{v.length ? (v.reduce((t, x) => t + x[0], 0) / v.length).toFixed(1) : '–'}</b></td>; })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="muted noprint" style={{ fontSize: 13 }}>
        Warna: <span className="g-a">≥80</span> · <span className="g-b">50–79</span> · <span className="g-c">&lt;50</span>. Angka kecil (cth. <sup>2</sup>) = bilangan cubaan. Keseluruhan = jumlah markah terbaik ÷ {W} minggu; kuiz yang belum dijawab dikira 0.
      </p>

      {sel && (
        <div className="modal" onClick={e => { if (e.target === e.currentTarget) setSel(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="gh" style={{ maxWidth: 620, maxHeight: '85vh', overflow: 'auto' }}>
            <h2 id="gh">{sel.nama}</h2>
            <p className="muted" style={{ margin: '0 0 12px' }}>{sel.matrik}{sel.kumpulan ? ` · ${sel.kumpulan}` : ''} · keseluruhan <b>{sel.overall}%</b> · {sel.done}/{W} kuiz</p>
            <table>
              <thead><tr><th>Minggu</th><th className="c">Cubaan</th><th className="c">Markah</th><th>Tarikh</th><th className="c">Tempoh</th></tr></thead>
              <tbody>
                {weeks.map(w => {
                  const ts = tries.filter(t => t[0] === sel.id && t[1] === w.n);
                  if (!ts.length) return <tr key={w.n}><td>M{w.n}</td><td colSpan={4} className="muted">Belum dijawab</td></tr>;
                  return ts.map((t, k) => (
                    <tr key={w.n + '-' + t[2]}>
                      <td>{k === 0 ? `M${w.n}` : ''}</td>
                      <td className="c">{t[2]}</td>
                      <td className={'c ' + cls(t[5]) + (t[5] === sel.best[w.n] ? ' strong' : '')}>{t[3]}/{t[4]} ({t[5]}%)</td>
                      <td>{dt(t[6])}</td>
                      <td className="c">{Math.floor(t[7] / 60)}:{String(t[7] % 60).padStart(2, '0')}</td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
            <div className="acts"><button className="btn" onClick={() => setSel(null)}>Tutup</button></div>
          </div>
        </div>
      )}
    </>
  );
}
