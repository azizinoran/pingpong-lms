'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import Confirm from '@/components/Confirm';
import DrawView from '@/components/DrawView';
import { CATS, Format, Gender, Kind, Person, ROUND_NAME, STATUS_LABEL, TEvent, TStatus, Tour, catKey, catLabel, matchOf } from '@/lib/tourney';
import MatchAdmin from './MatchAdmin';
import AutoRefresh from '@/components/AutoRefresh';

type EvForm = { kind: Kind; gender: Gender; on: boolean; format: Format; groups: number; bracket: number };
type Ask = { title: string; msg: string; ok: string; run: () => Promise<unknown> };
const STEPS: TStatus[] = ['draf', 'daftar', 'undi', 'main', 'tamat'];
const api = (data: Record<string, unknown>) => post('/api/admin/tournament', data);
const fmt = (e: { format: Format; groups: number; bracket: number }) => e.format === 'liga' ? (e.groups === 1 ? 'Liga · semua bertemu semua' : `Liga kumpulan · ${e.groups} kumpulan`) : `Kalah mati · ${ROUND_NAME[e.bracket] || 'Pusingan ' + e.bracket}`;

type Counts = { L: number; P: number; u: number };
export default function TourAdmin({ tours, termName, counts, students }: { tours: Tour[]; termName: string; counts: Counts; students: Person[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [creating, setCreating] = useState(!tours.length);

  async function run(fn: () => Promise<unknown>, okText: string) {
    setBusy(true); setMsg(null);
    try { const r = await fn() as { note?: string } | undefined; setMsg({ ok: true, t: r?.note || okText }); router.refresh(); return true; }
    catch (e) { setMsg({ ok: false, t: (e as Error).message }); return false; }
    finally { setBusy(false); }
  }
  const ctx = { busy, run, setAsk };

  return (
    <>
      <div className="pagehead">
        <div><h1>Anjurkan Pertandingan</h1><p className="muted" style={{ margin: '6px 0 0' }}>Pertandingan dalaman bagi {termName}. Pelajar mendaftar dan mengundi sendiri melalui menu <b>Sertai Pertandingan</b>.</p></div>
        {!creating && <button className="btn" onClick={() => setCreating(true)}>+ Pertandingan baru</button>}
      </div>
      {msg && <p className={msg.ok ? 'okmsg' : 'err'} role="status">{msg.t}</p>}
      {creating && <SetupForm title="Pertandingan baru" counts={counts} busy={busy} onCancel={tours.length ? () => setCreating(false) : undefined}
        onSave={async (name, events, multi) => { if (await run(() => api({ action: 'create', name, events, multi }), 'Pertandingan dicipta (Draf). Tekan "Buka pendaftaran" bila sedia.')) setCreating(false); }} />}
      {tours.some(t => t.status === 'main') && <AutoRefresh ms={15000} />}
      {tours.map(t => <TourCard key={t.id} t={t} counts={counts} students={students} {...ctx} />)}
      {ask && <Confirm title={ask.title} msg={ask.msg} okText={ask.ok} onCancel={() => setAsk(null)}
        onOk={() => { const a = ask; setAsk(null); run(a.run, 'Selesai.'); }} />}
    </>
  );
}

function SetupForm({ title, init, counts, busy, onSave, onCancel }: {
  title: string; init?: { name: string; multi: boolean; events: TEvent[] }; counts: Counts; busy: boolean;
  onSave: (name: string, events: EvForm[], multi: boolean) => void; onCancel?: () => void;
}) {
  const [name, setName] = useState(init?.name || 'Pertandingan Pingpong Dalaman');
  const [multi, setMulti] = useState(init?.multi ?? false);
  const [evs, setEvs] = useState<EvForm[]>(CATS.map(({ kind: k, gender: g }) => {
    const e = init?.events.find(x => x.kind === k && x.gender === g);
    return e ? { kind: k, gender: g, on: true, format: e.format, groups: e.groups, bracket: e.bracket } : { kind: k, gender: g, on: false, format: 'kalah', groups: 4, bracket: 32 };
  }));
  const upd = (e0: EvForm, p: Partial<EvForm>) => setEvs(v => v.map(e => e.kind === e0.kind && e.gender === e0.gender ? { ...e, ...p } : e));
  const who = (e: EvForm) => e.kind === 'mixed' ? `pasangan lelaki + perempuan` : e.gender === 'L' ? `${counts.L} pelajar lelaki` : e.gender === 'P' ? `${counts.P} pelajar perempuan` : `semua ${counts.L + counts.P + counts.u} pelajar`;
  return (
    <form className="card edit" style={{ marginBottom: 16 }} onSubmit={e => { e.preventDefault(); onSave(name, evs, multi); }}>
      <h2 style={{ fontSize: 24 }}>{title}</h2>
      <label className="f">Nama pertandingan<input value={name} onChange={e => setName(e.target.value)} maxLength={100} required /></label>
      <label className="item" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
        <input type="checkbox" checked={multi} onChange={e => setMulti(e.target.checked)} style={{ width: 20, minHeight: 20, marginTop: 2 }} />
        <span><b>Benarkan pelajar menyertai lebih daripada satu kategori</b>
          <span className="muted" style={{ display: 'block', fontSize: 14 }}>{multi ? 'Pelajar boleh main Perseorangan, Beregu dan Campuran sekali gus.' : 'Tidak ditanda: setiap pelajar hanya boleh menyertai SATU kategori (cth. sudah main Perseorangan, tidak boleh main Beregu). Sesuai untuk kelas yang ramai.'}</span></span>
      </label>
      <div className="cats">
        {evs.map(e => (
          <fieldset key={catKey(e.kind, e.gender)} className={'item' + (e.on ? '' : ' off')} style={{ margin: 0 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700 }}>
              <input type="checkbox" checked={e.on} onChange={x => upd(e, { on: x.target.checked })} style={{ width: 20, minHeight: 20, flex: 'none' }} />{catLabel(e.kind, e.gender)}
            </label>
            <span className="muted" style={{ fontSize: 13, marginTop: -4 }}>{who(e)}</span>
            {e.on && <>
              <label className="f">Format<select value={e.format} onChange={x => upd(e, { format: x.target.value as Format })}>
                <option value="kalah">Kalah mati</option><option value="liga">Liga kumpulan</option></select></label>
              {e.format === 'liga'
                ? <label className="f">Bilangan kumpulan<select value={e.groups} onChange={x => upd(e, { groups: Number(x.target.value) })}>
                  {Array.from({ length: 16 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? '1 kumpulan (semua bertemu semua)' : `${n} kumpulan (A–${'ABCDEFGHIJKLMNOP'[n - 1]})`}</option>)}</select></label>
                : <label className="f">Saiz carta (peringkat mula)<select value={e.bracket} onChange={x => upd(e, { bracket: Number(x.target.value) })}>
                  {[4, 8, 16, 32, 64].map(n => <option key={n} value={n}>{ROUND_NAME[n]} ({n} penyertaan)</option>)}</select></label>}
            </>}
          </fieldset>
        ))}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>Kalah mati: penyertaan dihadkan kepada saiz carta. Jika penyertaan kurang daripada saiz carta, petak kosong menjadi BYE (peserta itu terus mara). Jantina dikenal pasti daripada BIN/BINTI atau A/L, A/P pada nama (nama lain: tetapkan di tab Pelajar): kategori Wanita hanya dipaparkan kepada pelajar perempuan, kategori Lelaki kepada pelajar lelaki. Untuk kumpulan kecil (cth. 4 orang), pilih Liga 1 kumpulan supaya semua bertemu semua, atau Kalah mati Separuh Akhir.</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn" disabled={busy}>Simpan</button>
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Batal</button>}
      </div>
    </form>
  );
}

function TourCard({ t, counts, students, busy, run, setAsk }: { t: Tour; counts: Counts; students: Person[]; busy: boolean; run: (fn: () => Promise<unknown>, ok: string) => Promise<boolean>; setAsk: (a: Ask) => void }) {
  const [editing, setEditing] = useState(false);
  const status = (to: TStatus) => () => api({ action: 'status', id: t.id, status: to });
  const total = t.events.reduce((n, e) => n + e.entries.length, 0);
  if (editing) return <SetupForm title={`Ubah tetapan: ${t.name}`} init={t} counts={counts} busy={busy} onCancel={() => setEditing(false)}
    onSave={async (name, events, multi) => { if (await run(() => api({ action: 'update', id: t.id, name, events, multi }), 'Tetapan disimpan.')) setEditing(false); }} />;

  return (
    <section className="card tcard" style={{ marginBottom: 16 }}>
      <div className="evhead">
        <div><h2 style={{ fontSize: 28, margin: 0 }}>{t.name}</h2><span className="muted" style={{ fontSize: 14 }}>{t.multi ? 'Pelajar boleh menyertai lebih daripada satu kategori' : 'Satu kategori sahaja bagi setiap pelajar'}</span></div>
        <div className="steps" aria-label="Peringkat pertandingan">
          {STEPS.map((s, i) => <span key={s} className={'st' + (s === t.status ? ' on' : STEPS.indexOf(t.status) > i ? ' done' : '')}>{i + 1}. {STATUS_LABEL[s]}</span>)}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {t.status === 'draf' && <button className="btn" disabled={busy} onClick={() => run(status('daftar'), 'Pendaftaran dibuka. Pelajar kini nampak butang Sertai Pertandingan.')}>Buka pendaftaran</button>}
        {t.status === 'daftar' && <button className="btn" disabled={busy} onClick={() => setAsk({
          title: 'Tutup pendaftaran & mulakan undian?',
          msg: `${total} penyertaan akan dikunci. Jemputan pasangan yang belum dijawab akan dibatalkan. Pelajar kemudian boleh menekan Undi.`,
          ok: 'Mulakan undian', run: status('undi')
        })}>Tutup pendaftaran & mulakan undian</button>}
        {t.status === 'undi' && <button className="btn" disabled={busy} onClick={() => setAsk({
          title: 'Mulakan perlawanan?', msg: `Sistem akan menjana semua perlawanan dan memanggil perlawanan pertama ke ${t.tables} meja, dengan umpire dilantik secara automatik. Bilangan meja boleh diubah selepas ini. Semua penyertaan mesti sudah diundi.`,
          ok: 'Mulakan perlawanan', run: status('main')
        })}>▶ Mulakan perlawanan</button>}
        {t.status === 'main' && <button className="btn ghost" disabled={busy} onClick={() => setAsk({
          title: 'Tanda pertandingan selesai?', msg: 'Tiada lagi perlawanan dipanggil. Keputusan kekal dipaparkan dan boleh dibuka semula.', ok: 'Tanda selesai', run: status('tamat')
        })}>Tanda selesai</button>}
        {t.status === 'undi' && <button className="btn ghost" disabled={busy} onClick={() => run(status('tamat'), 'Pertandingan ditanda selesai.')}>Tanda selesai</button>}
        {t.status === 'tamat' && (t.events.some(e => e.matches.length)
          ? <button className="btn ghost" disabled={busy} onClick={() => run(status('main'), 'Perlawanan disambung semula.')}>Sambung perlawanan</button>
          : <button className="btn ghost" disabled={busy} onClick={() => run(status('undi'), 'Peringkat undian dibuka semula.')}>Buka semula undian</button>)}
        {(t.status === 'main' || t.status === 'tamat') && <button className="btn ghost" disabled={busy} onClick={() => setAsk({
          title: 'Kembali ke undian?', msg: 'SEMUA perlawanan dan keputusan akan dipadam. Keputusan undian (kumpulan/petak) kekal.', ok: 'Padam perlawanan', run: status('undi')
        })}>Kembali ke undian</button>}
        {t.status === 'daftar' && <button className="btn ghost" disabled={busy} onClick={() => run(status('draf'), 'Dikembalikan ke Draf. Pelajar tidak lagi nampak pertandingan ini.')}>Kembali ke draf</button>}
        {t.status === 'undi' && <button className="btn ghost" disabled={busy} onClick={() => setAsk({
          title: 'Kembali ke pendaftaran?', msg: 'Semua keputusan undian akan dikosongkan dan pendaftaran dibuka semula.', ok: 'Kembali ke pendaftaran', run: status('daftar')
        })}>Kembali ke pendaftaran</button>}
        {(t.status === 'draf' || t.status === 'daftar') && <button className="btn ghost" disabled={busy} onClick={() => setEditing(true)}>Ubah tetapan</button>}
        <button className="btn danger sm" style={{ marginLeft: 'auto' }} disabled={busy} onClick={() => setAsk({
          title: `Padam ${t.name}?`, msg: 'Semua penyertaan, jemputan dan keputusan undian akan dipadam. Tindakan ini tidak boleh dibatalkan.', ok: 'Padam pertandingan',
          run: () => api({ action: 'delete', id: t.id })
        })}>Padam</button>
      </div>
      {(t.status === 'main' || (t.status === 'tamat' && t.events.some(e => e.matches.length)))
        ? <MatchAdmin t={t} run={run} api={api} busy={busy} students={students} />
        : t.events.map(e => <EventAdmin key={e.id} e={e} status={t.status} busy={busy} run={run} setAsk={setAsk} />)}
    </section>
  );
}

function EventAdmin({ e, status, busy, run, setAsk }: { e: TEvent; status: TStatus; busy: boolean; run: (fn: () => Promise<unknown>, ok: string) => Promise<boolean>; setAsk: (a: Ask) => void }) {
  const left = e.entries.filter(x => !x.slot).length;
  const started = status === 'undi' || status === 'tamat';
  const sorted = [...e.entries].sort((a, b) => started ? (a.slot || '~').localeCompare(b.slot || '~', undefined, { numeric: true }) : 0);
  return (
    <div className="item" style={{ gap: 10 }}>
      <div className="evhead">
        <div><b style={{ fontSize: 20 }}>{catLabel(e.kind, e.gender)}</b><div className="muted" style={{ fontSize: 13 }}>{fmt(e)} · {e.entries.length} penyertaan{e.format === 'kalah' ? ` / ${e.bracket}` : ''}</div></div>
        {status === 'undi' && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn sm" disabled={busy || !left} onClick={() => run(() => api({ action: 'autoDraw', event: e.id }), `${left} penyertaan diundi secara automatik.`)}>Undi baki secara automatik ({left})</button>
          <button className="btn ghost sm" disabled={busy} onClick={() => setAsk({
            title: `Set semula undian ${catLabel(e.kind, e.gender)}?`, msg: 'Semua kedudukan dalam kategori ini dikosongkan dan pelajar perlu mengundi semula.', ok: 'Set semula',
            run: () => api({ action: 'resetDraw', event: e.id })
          })}>Set semula undian</button>
        </div>}
      </div>
      {e.format === 'kalah' && started && e.entries.length > 0 && e.entries.length <= e.bracket / 4 &&
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Hanya {e.entries.length} penyertaan untuk carta {e.bracket}. Pertimbangkan saiz carta yang lebih kecil (kembali ke pendaftaran → Ubah tetapan).</p>}
      {e.entries.length > 0 ? (
        <details open={!started}>
          <summary>Senarai penyertaan ({e.entries.length})</summary>
          <div className="scroll" style={{ marginTop: 8 }}>
            <table>
              <thead><tr><th className="c">#</th><th>{e.kind === 'single' ? 'Peserta' : 'Pasangan'}</th><th>Kumpulan kelas</th>{started && <th>Undian</th>}{status !== 'tamat' && <th></th>}</tr></thead>
              <tbody>
                {sorted.map((x, i) => (
                  <tr key={x.id}>
                    <td className="c muted">{i + 1}</td>
                    <td style={{ whiteSpace: 'normal' }}>{x.p1.nama}{x.p2 && <><br />{x.p2.nama}</>}</td>
                    <td>{x.p1.kumpulan}{x.p2 && x.p2.kumpulan !== x.p1.kumpulan ? ` / ${x.p2.kumpulan}` : ''}</td>
                    {started && <td>{x.slot ? (e.format === 'liga' ? `Kumpulan ${x.slot}` : `Petak ${x.slot} (P${matchOf(Number(x.slot))})`) : <span className="muted">belum</span>}</td>}
                    {status !== 'tamat' && <td><button className="btn danger sm" disabled={busy} onClick={() => setAsk({
                      title: 'Buang penyertaan ini?', msg: `${x.p1.nama}${x.p2 ? ' & ' + x.p2.nama : ''} akan dibuang daripada ${catLabel(e.kind, e.gender)}.${status === 'undi' ? ' Undian kategori ini akan diset semula.' : ''}`,
                      ok: 'Buang', run: () => api({ action: 'removeEntry', entry: x.id })
                    })}>Buang</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : <p className="muted" style={{ margin: 0 }}>Belum ada penyertaan.</p>}
      {started && <DrawView e={e} started />}
    </div>
  );
}
