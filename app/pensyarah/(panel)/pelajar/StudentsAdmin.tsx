'use client';
import { useEffect, useMemo, useState } from 'react';
import { gender } from '@/lib/tourney';

const PER = 10;

/** Nama tanpa BIN/BINTI: pensyarah tetapkan jantina secara manual (untuk kategori pertandingan). */
function SexPick({ s, busy, onSet }: { s: { sex: 'L' | 'P' | null }; busy: boolean; onSet: (sex: 'L' | 'P' | null) => void }) {
  return (
    <span className={'sexpick' + (s.sex ? '' : ' need')} role="group" aria-label="Tetapkan jantina">
      {!s.sex && <span className="q">Jantina?</span>}
      {(['L', 'P'] as const).map(x => (
        <button key={x} type="button" disabled={busy} aria-pressed={s.sex === x} className={s.sex === x ? 'on' : ''}
          title={x === 'L' ? 'Tetapkan lelaki' : 'Tetapkan perempuan'} onClick={() => onSet(s.sex === x ? null : x)}>{x === 'L' ? '♂ Lelaki' : '♀ Perempuan'}</button>
      ))}
    </span>
  );
}
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';

type S = { id: string; nama: string; sex: 'L' | 'P' | null; matrik: string; kumpulan: string; registered: boolean; last: string | null; locked: boolean };

function parseRows(text: string) {
  return text.replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    .map(l => l.split(l.includes('\t') ? '\t' : l.includes(';') ? ';' : ',').map(c => c.trim().replace(/^"|"$/g, '')))
    .filter(c => !(c[0]?.toLowerCase().startsWith('nama') && (c[1] || '').toLowerCase().includes('matrik')))
    .map(c => ({ nama: c[0] || '', matrik: c[1] || '', kumpulan: c[2] || '' }))
    .filter(r => r.nama && r.matrik);
}

export default function StudentsAdmin({ weeks, students, progress, attempts }: {
  weeks: number[]; students: S[];
  progress: [string, number, number][]; attempts: [string, number, number, number, number, number][];
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<S | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [askDel, setAskDel] = useState(false);
  const [page, setPage] = useState(1);
  const [needSex, setNeedSex] = useState(false);

  const P = useMemo(() => { const m: Record<string, Record<number, number>> = {}; progress.forEach(([s, w, sec]) => { (m[s] ||= {})[w] = sec; }); return m; }, [progress]);
  const A = useMemo(() => { const m: Record<string, Record<number, { pct: number; score: number; total: number; tries: number }>> = {}; attempts.forEach(([s, w, pct, score, total, tries]) => { (m[s] ||= {})[w] = { pct, score, total, tries }; }); return m; }, [attempts]);
  const groups = [...new Set(students.map(s => s.kumpulan).filter(Boolean))].sort();
  const nSex = students.filter(s => !gender(s.nama) && !s.sex).length;
  const list = students.filter(s => (!needSex || !gender(s.nama)) && (!grp || s.kumpulan === grp) && (!q || (s.nama + ' ' + s.matrik + ' ' + s.kumpulan).toLowerCase().includes(q.toLowerCase())));
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const cur = Math.min(page, pages);
  const shown = list.slice((cur - 1) * PER, cur * PER);
  useEffect(() => { setPage(1); }, [q, grp, needSex]);
  const preview = parseRows(text);
  const pickedList = students.filter(s => picked.has(s.id));
  const allOn = shown.length > 0 && shown.every(s => picked.has(s.id));
  const toggle = (id: string) => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setPicked(p => { const n = new Set(p); shown.forEach(s => allOn ? n.delete(s.id) : n.add(s.id)); return n; });

  async function act(data: Record<string, unknown>, okMsg: string) {
    setBusy(true); setMsg('');
    try { const r = await post<any>('/api/admin/students', data); setMsg(okMsg); router.refresh(); return r; }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="pagehead">
        <div><h1>Pelajar ({students.length})</h1><p className="muted" style={{ margin: '6px 0 0' }}>Minit tontonan dan markah kuiz bagi setiap minggu.</p></div>
        <div className="tools" style={{ margin: 0 }}>
          <a className="btn ghost" href="/api/admin/export">Muat turun CSV</a>
        </div>
      </div>

      <section className="card" style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: 22 }}>Tambah pelajar</h2>
        <form className="tools" style={{ margin: '8px 0 0' }} onSubmit={async e => {
          e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
          const nama = String(f.get('nama') || ''), matrik = String(f.get('matrik') || '');
          const r = await act({ action: 'add', nama, matrik, kumpulan: f.get('kumpulan') }, `${nama} (${matrik.toUpperCase()}) ditambah. Pelajar boleh pilih "Daftar kali pertama".`);
          if (r) form.reset();
        }}>
          <label className="f" style={{ flex: '2 1 240px' }}>Nama penuh<input name="nama" required maxLength={100} /></label>
          <label className="f" style={{ flex: '1 1 150px' }}>No. matrik<input name="matrik" required maxLength={30} style={{ textTransform: 'uppercase' }} /></label>
          <label className="f" style={{ flex: '1 1 120px' }}>Kumpulan<input name="kumpulan" maxLength={40} list="grp-list" placeholder="cth: DET1A" /></label>
          <datalist id="grp-list">{groups.map(g => <option key={g} value={g} />)}</datalist>
          <button className="btn" disabled={busy}>Tambah</button>
        </form>
      </section>

      <details className="card" open={!students.length} style={{ marginBottom: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, minHeight: 32 }}>Import senarai pelajar</summary>
        <div className="edit" style={{ marginTop: 12 }}>
          <p className="muted" style={{ margin: 0 }}>Salin terus dari Excel (3 lajur: <b>Nama, Matrik, Kumpulan</b>) dan tampal di bawah, atau pilih fail CSV. Selepas diimport, pelajar mendaftar sendiri di halaman utama (<b>Daftar kali pertama</b>) dan mencipta kata laluan. Matrik yang sudah ada hanya dikemas kini nama dan kumpulannya.</p>
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder={'Nur Aisyah binti Ahmad\t12DEE23F1001\tDEE3A\nMuhammad Hakim bin Ali\t12DEE23F1002\tDEE3A'} rows={6} />
          <div className="tools" style={{ margin: 0 }}>
            <label className="btn ghost sm" style={{ cursor: 'pointer' }}>Pilih fail CSV
              <input type="file" accept=".csv,.txt" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
            </label>
            <span className="muted">{preview.length} baris sah dikesan</span>
            <button className="btn" disabled={busy || !preview.length} onClick={async () => {
              const r = await act({ action: 'import', rows: preview }, '');
              if (r) { setMsg(`${r.created} pelajar baharu ditambah, ${r.updated} dikemas kini. Minta pelajar pilih "Daftar kali pertama" di halaman utama.`); setText(''); }
            }}>Import {preview.length || ''} pelajar</button>
          </div>
        </div>
      </details>

      <div className="tools">
        <label className="f">Cari<input value={q} onChange={e => setQ(e.target.value)} placeholder="Nama atau matrik" style={{ width: 240 }} /></label>
        {groups.length > 0 && <label className="f">Kumpulan<select value={grp} onChange={e => setGrp(e.target.value)} style={{ width: 160 }}><option value="">Semua</option>{groups.map(g => <option key={g}>{g}</option>)}</select></label>}
        {(nSex > 0 || needSex) && <button type="button" className={'btn sm ' + (needSex ? '' : 'ghost')} onClick={() => setNeedSex(v => !v)}>
          {needSex ? 'Tunjuk semua pelajar' : `⚠ ${nSex} pelajar belum ditetapkan jantina`}</button>}
        {picked.size > 0 && <>
          <button className="btn danger sm" disabled={busy} onClick={() => setAskDel(true)}>Padam dipilih ({picked.size})</button>
          <button className="btn ghost sm" onClick={() => setPicked(new Set())}>Batal pilihan</button>
        </>}
        <span className="muted" style={{ marginLeft: 'auto' }}>{list.length ? `${(cur - 1) * PER + 1}–${Math.min(cur * PER, list.length)} daripada ${list.length}` : '0 pelajar'}</span>
      </div>
      {msg && <p className={/salah|tidak|ralat|gagal/i.test(msg) ? 'err' : 'okmsg'} role="status">{msg}</p>}

      <div className="card scroll" style={{ padding: 0 }}>
        <table className="stutable">
          <thead><tr><th className="c"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Pilih semua di halaman ini" style={{ width: 18, minHeight: 18 }} /></th><th>Nama</th><th>Matrik</th><th>Kumpulan</th><th>Akaun</th><th>Log masuk</th>{weeks.map(w => <th key={w} className="c">M{w}</th>)}<th className="c">Minit</th><th className="c">Purata</th><th></th></tr></thead>
          <tbody>
            {shown.map(s => {
              const pr = P[s.id] || {}, at = A[s.id] || {};
              const tot = Object.values(pr).reduce((t, x) => t + x, 0), qs = Object.values(at);
              const avg = qs.length ? Math.round(qs.reduce((t, x) => t + x.pct, 0) / qs.length) : null;
              return (
                <tr key={s.id} className={picked.has(s.id) ? 'picked' : ''}>
                  <td className="c"><input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} aria-label={'Pilih ' + s.nama} style={{ width: 18, minHeight: 18 }} /></td>
                  <td>{s.nama}{s.locked && <span className="chip bad" style={{ marginLeft: 6 }}>dikunci</span>}{!gender(s.nama) && <SexPick s={s} busy={busy} onSet={sex => act({ action: 'setSex', id: s.id, sex }, sex ? `${s.nama} ditetapkan sebagai ${sex === 'L' ? 'lelaki' : 'perempuan'}.` : `Jantina ${s.nama} dikosongkan.`)} />}</td>
                  <td>{s.matrik}</td><td>{s.kumpulan}</td>
                  <td>{s.registered ? <span className="chip ok">Berdaftar</span> : <span className="chip">Belum daftar</span>}</td>
                  <td className="muted">{s.last ? new Date(s.last).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' }) : 'Belum'}</td>
                  {weeks.map(w => {
                    const sec = pr[w] || 0, a = at[w];
                    if (!sec && !a) return <td key={w} className="c muted">·</td>;
                    return <td key={w} className={'c ' + (a ? (a.pct >= 50 ? 'pass' : 'fail') : '')} title={a ? `Terbaik ${a.score}/${a.total} · ${a.tries} cubaan` : ''}>{a ? a.pct + '%' : '–'}<span className="m">{Math.floor(sec / 60)} min{a && a.tries > 1 ? ` · ${a.tries}×` : ''}</span></td>;
                  })}
                  <td className="c">{Math.floor(tot / 60)}</td>
                  <td className="c">{avg === null ? '–' : avg + '%'}</td>
                  <td><button className="btn ghost sm" onClick={() => { setSel(s); setMsg(''); }}>Urus</button></td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={weeks.length + 9} className="muted">Tiada pelajar.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && <nav className="pager" aria-label="Halaman senarai pelajar">
        <button className="btn ghost sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>← Sebelum</button>
        {Array.from({ length: pages }, (_, i) => i + 1).map(n => <button key={n} className={'btn sm ' + (n === cur ? '' : 'ghost')} aria-current={n === cur ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>)}
        <button className="btn ghost sm" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Seterusnya →</button>
      </nav>}



      {askDel && (
        <div className="modal" onKeyDown={e => { if (e.key === 'Escape') setAskDel(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="dh" style={{ maxWidth: 520 }}>
            <h2 id="dh">Padam {pickedList.length} pelajar?</h2>
            <p style={{ margin: '0 0 8px' }}>Semua rekod mereka (masa tonton, markah kuiz, Tunjuk Cara dan Mini Projek) akan dipadam dan <b>tidak boleh dikembalikan</b>.</p>
            <ul className="list" style={{ maxHeight: 220, overflow: 'auto' }}>{pickedList.map(s => <li key={s.id}><span>{s.nama}</span><span className="muted">{s.matrik}</span></li>)}</ul>
            <div className="acts">
              <button className="btn ghost" onClick={() => setAskDel(false)}>Batal</button>
              <button className="btn danger" disabled={busy} onClick={async () => {
                const r = await act({ action: 'deleteMany', ids: pickedList.map(s => s.id) }, '');
                if (r) { setMsg(`${r.count} pelajar dipadam.`); setPicked(new Set()); }
                setAskDel(false);
              }}>Padam {pickedList.length} pelajar</button>
            </div>
          </div>
        </div>
      )}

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
            <button className="btn ghost sm" disabled={busy || !s.registered} onClick={() => act({ action: 'resetPassword', id: s.id }, `Kata laluan ${s.nama} direset. Pelajar perlu "Daftar kali pertama" semula.`)}>Reset kata laluan</button>
            <span className="muted" style={{ fontSize: 14 }}>{s.registered ? 'Pelajar akan mendaftar semula dengan kata laluan baharu.' : 'Pelajar belum mendaftar.'}</span>
          </div>
          <div className="tools" style={{ margin: 0 }}>
            <label className="f">Reset kuiz minggu<select value={week} onChange={e => setWeek(Number(e.target.value))} style={{ width: 170 }}>
              {weeks.map(w => <option key={w} value={w}>M{w}{attempts[w] ? ` (${attempts[w].pct}%)` : ''}</option>)}</select></label>
            <button className="btn ghost sm" disabled={busy} onClick={() => act({ action: 'resetQuiz', id: s.id, week }, `Semua cubaan kuiz minggu ${week} dipadam. Pelajar dapat semula cubaan penuh.`)}>Reset kuiz</button>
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
