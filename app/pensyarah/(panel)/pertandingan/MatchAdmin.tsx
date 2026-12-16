'use client';
import { useState } from 'react';
import Link from 'next/link';
import ScoreForm from '@/components/ScoreForm';
import { KnockoutView, LeagueView, QueueList, entriesOf, matchLabel } from '@/components/MatchViews';
import { Match, Person, Tour, catLabel, entryName } from '@/lib/tourney';

type Run = (fn: () => Promise<unknown>, ok: string) => Promise<boolean>;
type Api = (d: Record<string, unknown>) => Promise<unknown>;

export default function MatchAdmin({ t, run, api, busy, students }: { t: Tour; run: Run; api: Api; busy: boolean; students: Person[] }) {
  const [tables, setTables] = useState(String(t.tables));
  const [mins, setMins] = useState(String(t.minutes));
  const [edit, setEdit] = useState<Match | null>(null);
  const E = entriesOf(t);
  const all = t.events.flatMap(e => e.matches);
  const live = all.filter(m => m.status === 'main');
  const done = all.filter(m => m.status === 'selesai').length, total = all.filter(m => !['bye', 'kosong'].includes(m.status)).length;
  const n = Math.max(t.tables, ...live.map(m => m.table_no || 0));
  const nm = (id: string | null) => (id && E.get(id) ? entryName(E.get(id)!) : '—');
  const editBtn = (m: Match) => (m.status === 'sedia' || m.status === 'main' || m.status === 'selesai') && m.e1 && m.e2
    ? <button type="button" className="linkish" onClick={() => setEdit(m)}>{m.status === 'selesai' ? 'ubah' : 'skor'}</button> : null;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="evhead">
        <b>{done}/{total} perlawanan selesai</b>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
          {t.status === 'main' && <form style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault(); run(() => api({ action: 'tables', id: t.id, tables: Number(tables), minutes: Number(mins) }), `Tetapan meja disimpan: ${tables} meja.`); }}>
            <label className="f" style={{ width: 120 }}>Bilangan meja<input type="number" min={1} max={30} value={tables} onChange={e => setTables(e.target.value)} /></label>
            <label className="f" style={{ width: 150 }}>Minit / perlawanan<input type="number" min={5} max={60} value={mins} onChange={e => setMins(e.target.value)} /></label>
            <button className="btn ghost sm" disabled={busy}>Simpan</button>
          </form>}
          <Link className="btn sm" href={`/pensyarah/papan/${t.id}`} target="_blank">📺 Papan perlawanan</Link>
        </div>
      </div>

      {t.status === 'main' && <section>
        <h3 className="sub">Meja</h3>
        <div className="tboard">
          {Array.from({ length: n }, (_, i) => i + 1).map(no => {
            const m = live.find(x => x.table_no === no);
            return (
              <div key={no} className={'tbl' + (m ? ' on' : '') + (no > t.tables ? ' extra' : '')}>
                <div className="th">Meja {no}</div>
                {m ? <>
                  <div className="tcat">{matchLabel(t, m)}</div>
                  <div className="tvs"><span>{nm(m.e1)}</span><i>lawan</i><span>{nm(m.e2)}</span></div>
                  <div className="tump">Umpire: <b>{m.umpire?.nama || '⚠ tiada'}</b></div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    <button className="btn sm" disabled={busy} onClick={() => setEdit(m)}>Skor</button>
                    <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api({ action: 'reumpire', match: m.id }), 'Umpire ditukar.')}>Tukar umpire</button>
                    <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api({ action: 'uncall', match: m.id }), 'Perlawanan dipulangkan ke giliran.')}>Pulangkan</button>
                  </div>
                  <select aria-label="Pilih umpire secara manual" value="" disabled={busy} style={{ minHeight: 34, fontSize: 13 }}
                    onChange={e => e.target.value && run(() => api({ action: 'reumpire', match: m.id, student: e.target.value }), 'Umpire ditetapkan.')}>
                    <option value="">Pilih umpire secara manual…</option>
                    {students.map(s => <option key={s.id} value={s.id}>{s.nama} ({s.kumpulan})</option>)}
                  </select>
                </> : <div className="muted">Kosong</div>}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 8 }}><button className="btn ghost sm" disabled={busy} onClick={() => run(() => api({ action: 'dispatch', id: t.id }), 'Meja kosong diisi.')}>Isi meja kosong sekarang</button></div>
      </section>}

      {t.status === 'main' && <section><h3 className="sub">Giliran</h3><QueueList t={t} limit={10} /></section>}

      {t.events.map(e => (
        <section key={e.id} className="item" style={{ gap: 10 }}>
          <b style={{ fontSize: 20 }}>{catLabel(e.kind, e.gender)}</b>
          {e.format === 'liga' ? <LeagueView e={e} onMatch={editBtn} /> : <KnockoutView e={e} onMatch={editBtn} />}
        </section>
      ))}

      {edit && (
        <div className="modal" onKeyDown={e => { if (e.key === 'Escape') setEdit(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="sk" style={{ maxWidth: 520 }}>
            <h2 id="sk" style={{ fontSize: 24 }}>{edit.status === 'selesai' ? 'Ubah keputusan' : 'Masukkan keputusan'}</h2>
            <p className="muted" style={{ margin: '0 0 10px', fontSize: 13 }}>{matchLabel(t, edit)}{edit.umpire && ` · Umpire: ${edit.umpire.nama}`}</p>
            <ScoreForm a={nm(edit.e1)} b={nm(edit.e2)} initial={edit.sets} busy={busy}
              onSubmit={sets => run(() => api({ action: 'score', match: edit.id, sets }), 'Keputusan disimpan.').then(ok => ok && setEdit(null))} />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api({ action: 'score', match: edit.id, walkover: 1 }), 'Menang W/O direkod.').then(ok => ok && setEdit(null))}>W/O: {nm(edit.e1)} menang</button>
              <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api({ action: 'score', match: edit.id, walkover: 2 }), 'Menang W/O direkod.').then(ok => ok && setEdit(null))}>W/O: {nm(edit.e2)} menang</button>
              {edit.status === 'selesai' && <button className="btn danger sm" disabled={busy} onClick={() => run(() => api({ action: 'undo', match: edit.id }), 'Keputusan dibatalkan.').then(ok => ok && setEdit(null))}>Batalkan keputusan</button>}
              <button className="btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => setEdit(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
