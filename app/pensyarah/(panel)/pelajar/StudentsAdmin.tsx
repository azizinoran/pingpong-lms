'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';

type S = { id: string; nama: string; matrik: string; kumpulan: string; pin: string; last: string | null; locked: boolean };

function parseRows(text: string) {
  return text.replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    .map(l => l.split(l.includes('\t') ? '\t' : l.includes(';') ? ';' : ',').map(c => c.trim().replace(/^"|"$/g, '')))
    .filter(c => !(c[0]?.toLowerCase().startsWith('nama') && (c[1] || '').toLowerCase().includes('matrik')))
    .map(c => ({ nama: c[0] || '', matrik: c[1] || '', kumpulan: c[2] || '' }))
    .filter(r => r.nama && r.matrik);
}

export default function StudentsAdmin({ weeks, students, progress, attempts }: {
  weeks: number[]; students: S[];
  progress: [string, number, number][]; attempts: [string, number, number, number, number][];
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<S | null>(null);

  const P = useMemo(() => { const m: Record<string, Record<number, number>> = {}; progress.forEach(([s, w, sec]) => { (m[s] ||= {})[w] = sec; }); return m; }, [progress]);
  const A = useMemo(() => { const m: Record<string, Record<number, { pct: number; score: number; total: number }>> = {}; attempts.forEach(([s, w, pct, score, total]) => { (m[s] ||= {})[w] = { pct, score, total }; }); return m; }, [attempts]);
  const groups = [...new Set(students.map(s => s.kumpulan).filter(Boolean))].sort();
  const list = students.filter(s => (!grp || s.kumpulan === grp) && (!q || (s.nama + ' ' + s.matrik + ' ' + s.kumpulan).toLowerCase().includes(q.toLowerCase())));
  const preview = parseRows(text);

  async function act(data: Record<string, unknown>, okMsg: string) {
    setBusy(true); setMsg('');
    try { const r = await post<any>('/api/admin/students', data); setMsg(typeof okMsg === 'string' ? okMsg.replace('{pin}', r.pin ?? '') : ''); router.refresh(); return r; }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="pagehead">
        <div><h1>Pelajar ({students.length})</h1><p className="muted" style={{ margin: '6px 0 0' }}>Minit tontonan dan markah kuiz bagi setiap minggu.</p></div>
        <div className="tools" style={{ margin: 0 }}>
          <a className="btn ghost" href="/api/admin/export">Muat turun CSV</a>
          <a className="btn ghost" href={'/pensyarah/pelajar/slip' + (grp ? '?kumpulan=' + encodeURIComponent(grp) : '')}>Cetak slip PIN</a>
        </div>
      </div>

      <details className="card" open={!students.length} style={{ marginBottom: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, minHeight: 32 }}>Import senarai pelajar</summary>
        <div className="edit" style={{ marginTop: 12 }}>
          <p className="muted" style={{ margin: 0 }}>Salin terus dari Excel (3 lajur: <b>Nama, Matrik, Kumpulan</b>) dan tampal di bawah, atau pilih fail CSV. Pelajar baharu akan diberi PIN 4 digit. Matrik yang sudah ada hanya dikemas kini nama dan kumpulannya.</p>
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder={'Nur Aisyah binti Ahmad\t12DEE23F1001\tDEE3A\nMuhammad Hakim bin Ali\t12DEE23F1002\tDEE3A'} rows={6} />
          <div className="tools" style={{ margin: 0 }}>
            <label className="btn ghost sm" style={{ cursor: 'pointer' }}>Pilih fail CSV
              <input type="file" accept=".csv,.txt" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
            </label>
            <span className="muted">{preview.length} baris sah dikesan</span>
            <button className="btn" disabled={busy || !preview.length} onClick={async () => {
              const r = await act({ action: 'import', rows: preview }, '');
              if (r) { setMsg(`${r.created} pelajar baharu ditambah, ${r.updated} dikemas kini. Cetak slip PIN untuk diedarkan.`); setText(''); }
            }}>Import {preview.length || ''} pelajar</button>
          </div>
        </div>
      </details>

      <div className="tools">
        <label className="f">Cari<input value={q} onChange={e => setQ(e.target.value)} placeholder="Nama atau matrik" style={{ width: 240 }} /></label>
        {groups.length > 0 && <label className="f">Kumpulan<select value={grp} onChange={e => setGrp(e.target.value)} style={{ width: 160 }}><option value="">Semua</option>{groups.map(g => <option key={g}>{g}</option>)}</select></label>}
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}><input type="checkbox" checked={showPin} onChange={e => setShowPin(e.target.checked)} style={{ width: 20, minHeight: 20 }} />Tunjuk PIN</label>
        <span className="muted" style={{ marginLeft: 'auto' }}>{list.length} dipaparkan</span>
      </div>
      {msg && <p className={/salah|tidak|ralat|gagal/i.test(msg) ? 'err' : 'okmsg'} role="status">{msg}</p>}

      <div className="card scroll" style={{ padding: 8 }}>
        <table>
          <thead><tr><th>Nama</th><th>Matrik</th><th>Kumpulan</th><th>PIN</th><th>Log masuk</th>{weeks.map(w => <th key={w} className="c">M{w}</th>)}<th className="c">Minit</th><th className="c">Purata</th><th></th></tr></thead>
          <tbody>
            {list.map(s => {
              const pr = P[s.id] || {}, at = A[s.id] || {};
              const tot = Object.values(pr).reduce((t, x) => t + x, 0), qs = Object.values(at);
              const avg = qs.length ? Math.round(qs.reduce((t, x) => t + x.pct, 0) / qs.length) : null;
              return (
                <tr key={s.id}>
                  <td>{s.nama}{s.locked && <span className="chip bad" style={{ marginLeft: 6 }}>dikunci</span>}</td>
                  <td>{s.matrik}</td><td>{s.kumpulan}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>{showPin ? s.pin : '••••'}</td>
                  <td className="muted">{s.last ? new Date(s.last).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' }) : 'Belum'}</td>
                  {weeks.map(w => {
                    const sec = pr[w] || 0, a = at[w];
                    if (!sec && !a) return <td key={w} className="c muted">·</td>;
                    return <td key={w} className={'c ' + (a ? (a.pct >= 50 ? 'pass' : 'fail') : '')} title={a ? `${a.score}/${a.total}` : ''}>{a ? a.pct + '%' : '–'}<span className="m">{Math.floor(sec / 60)} min</span></td>;
                  })}
                  <td className="c">{Math.floor(tot / 60)}</td>
                  <td className="c">{avg === null ? '–' : avg + '%'}</td>
                  <td><button className="btn ghost sm" onClick={() => { setSel(s); setMsg(''); }}>Urus</button></td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={weeks.length + 8} className="muted">Tiada pelajar.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="tools" style={{ marginTop: 18 }}>
        <button className="btn danger sm" disabled={busy || !students.length} onClick={() => {
          if (window.confirm('Jana PIN baharu untuk SEMUA pelajar? PIN lama tidak lagi boleh digunakan.')) act({ action: 'resetAllPins' }, 'Semua PIN telah dijana semula. Cetak slip baharu.');
        }}>Jana semula semua PIN</button>
      </div>

      {sel && <Manage s={sel} weeks={weeks} attempts={A[sel.id] || {}} busy={busy} close={() => setSel(null)} act={act} />}
    </>
  );
}

function Manage({ s, weeks, attempts, busy, close, act }: {
  s: S; weeks: number[]; attempts: Record<number, { pct: number }>; busy: boolean; close: () => void;
  act: (d: Record<string, unknown>, m: string) => Promise<any>;
}) {
  const [nama, setNama] = useState(s.nama);
  const [kumpulan, setKumpulan] = useState(s.kumpulan);
  const [week, setWeek] = useState(weeks.find(w => attempts[w]) || 1);
  const [pin, setPin] = useState('');
  const [sure, setSure] = useState(false);
  return (
    <div className="modal" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mh" style={{ maxWidth: 520 }}>
        <h2 id="mh">{s.nama}</h2>
        <p className="muted" style={{ margin: '0 0 14px' }}>{s.matrik}</p>
        <div className="edit">
          <div className="row2">
            <label className="f">Nama<input value={nama} onChange={e => setNama(e.target.value)} /></label>
            <label className="f">Kumpulan<input value={kumpulan} onChange={e => setKumpulan(e.target.value)} /></label>
          </div>
          <button className="btn ghost sm" disabled={busy} onClick={() => act({ action: 'update', id: s.id, nama, kumpulan }, 'Maklumat pelajar dikemas kini.')}>Simpan nama & kumpulan</button>
          <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
          <div className="tools" style={{ margin: 0 }}>
            <button className="btn ghost sm" disabled={busy} onClick={async () => { const r = await act({ action: 'resetPin', id: s.id }, 'PIN baharu: {pin}'); if (r) setPin(r.pin); }}>Reset PIN</button>
            {pin && <span className="okmsg">PIN baharu: <b style={{ fontSize: 22 }}>{pin}</b></span>}
          </div>
          <div className="tools" style={{ margin: 0 }}>
            <label className="f">Reset kuiz minggu<select value={week} onChange={e => setWeek(Number(e.target.value))} style={{ width: 170 }}>
              {weeks.map(w => <option key={w} value={w}>M{w}{attempts[w] ? ` (${attempts[w].pct}%)` : ''}</option>)}</select></label>
            <button className="btn ghost sm" disabled={busy} onClick={() => act({ action: 'resetQuiz', id: s.id, week }, `Kuiz minggu ${week} direset. Pelajar boleh menjawab semula.`)}>Reset kuiz</button>
          </div>
          <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
          {sure
            ? <button className="btn danger sm" disabled={busy} onClick={async () => { await act({ action: 'delete', id: s.id }, 'Pelajar dipadam.'); close(); }}>Sahkan: padam pelajar & semua rekodnya</button>
            : <button className="btn danger sm" onClick={() => setSure(true)}>Padam pelajar</button>}
        </div>
        <div className="acts"><button className="btn" onClick={close}>Tutup</button></div>
      </div>
    </div>
  );
}
