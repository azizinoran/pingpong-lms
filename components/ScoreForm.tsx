'use client';
import { useState } from 'react';
import { BEST_OF, checkSets } from '@/lib/tourney';

/** Borang skor best of 3 (11 mata). Nilai dari sudut pemain A. */
export default function ScoreForm({ a, b, initial, busy, onSubmit, extra }: {
  a: string; b: string; initial?: [number, number][] | null; busy?: boolean;
  onSubmit: (sets: [number, number][]) => void; extra?: React.ReactNode;
}) {
  const [rows, setRows] = useState<string[][]>(Array.from({ length: BEST_OF }, (_, i) => initial?.[i] ? [String(initial[i][0]), String(initial[i][1])] : ['', '']));
  const [err, setErr] = useState('');
  const filled = rows.filter(r => r[0] !== '' && r[1] !== '').map(r => [Number(r[0]), Number(r[1])] as [number, number]);
  const sa = filled.filter(([x, y]) => x > y).length, sb = filled.filter(([x, y]) => y > x).length;
  const set = (i: number, k: number, v: string) => setRows(rs => rs.map((r, j) => j === i ? (k ? [r[0], v] : [v, r[1]]) : r));
  return (
    <form className="scoreform" onSubmit={e => {
      e.preventDefault();
      const r = checkSets(rows.map(x => [x[0], x[1]]));
      if ('error' in r) { setErr(r.error); return; }
      setErr(''); onSubmit(r.sets);
    }}>
      <div className="sgrid">
        <span />
        <b className="sname">{a}</b>
        <b className="sname">{b}</b>
        {rows.map((r, i) => (
          <div key={i} style={{ display: 'contents' }}>
            <span className="muted">Set {i + 1}</span>
            <input inputMode="numeric" aria-label={`Set ${i + 1} ${a}`} value={r[0]} onChange={e => set(i, 0, e.target.value.replace(/\D/g, '').slice(0, 2))} />
            <input inputMode="numeric" aria-label={`Set ${i + 1} ${b}`} value={r[1]} onChange={e => set(i, 1, e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </div>
        ))}
        <span className="muted">Set dimenangi</span><b className="c">{sa}</b><b className="c">{sb}</b>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>Best of 3 · 11 mata · menang 2 set (2-0 atau 2-1). Jika 10-10, teruskan sehingga beza 2 mata. Set 3 dibiarkan kosong jika 2-0.</p>
      {err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" disabled={busy}>Hantar keputusan</button>{extra}</div>
    </form>
  );
}
