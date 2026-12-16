'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import Confirm from '@/components/Confirm';

type T = { id: number; name: string; is_active: boolean; locked: boolean; created_at: string; students: number; registered: number };
type Ask = { title: string; msg: string; ok: string; run: () => Promise<unknown> };

export default function TermsAdmin({ terms, current }: { terms: T[]; current: number }) {
  const router = useRouter();
  const active = terms.find(t => t.is_active);
  const [name, setName] = useState('');
  const [from, setFrom] = useState(active?.id || terms[0]?.id || 0);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [edit, setEdit] = useState<{ id: number; name: string } | null>(null);

  async function run(fn: () => Promise<unknown>, okText: string) {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, t: okText }); router.refresh(); }
    catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
    finally { setBusy(false); }
  }
  const act = (data: Record<string, unknown>) => post('/api/admin/terms', data);

  return (
    <>
      <div className="pagehead"><div>
        <h1>Sesi Pengajian</h1>
        <p className="muted" style={{ margin: '6px 0 0' }}>Pelajar hanya boleh log masuk ke <b>sesi aktif</b>. Sesi lama kekal sebagai rekod dan boleh dilihat melalui pilihan &quot;Sesi&quot; di bahagian atas.</p>
      </div></div>
      {msg && <p className={msg.ok ? 'okmsg' : 'err'} role="status">{msg.t}</p>}

      <div className="grid2">
        <section className="card scroll" style={{ padding: 0 }}>
          <table>
            <thead><tr><th>Sesi</th><th>Status</th><th className="c">Pelajar</th><th>Dicipta</th><th>Tindakan</th></tr></thead>
            <tbody>
              {terms.map(t => (
                <tr key={t.id} className={t.id === current ? 'picked' : ''}>
                  <td style={{ whiteSpace: 'normal', minWidth: 170 }}>
                    {edit?.id === t.id ? (
                      <form style={{ display: 'flex', gap: 6 }} onSubmit={e => { e.preventDefault(); const n = edit.name; setEdit(null); run(() => act({ action: 'rename', id: t.id, name: n }), 'Nama sesi dikemas kini.'); }}>
                        <input value={edit.name} onChange={e => setEdit({ id: t.id, name: e.target.value })} maxLength={60} autoFocus aria-label="Nama sesi" style={{ minHeight: 36 }} />
                        <button className="btn sm">Simpan</button>
                      </form>
                    ) : <><b>{t.name}</b>{t.id === current && <div className="muted" style={{ fontSize: 13 }}>sedang dilihat</div>}</>}
                  </td>
                  <td>{t.is_active ? <span className="chip ok">Aktif</span> : t.locked ? <span className="chip">🔒 Dikunci</span> : <span className="chip warn">Tidak dikunci</span>}</td>
                  <td className="c">{t.students}<div className="muted" style={{ fontSize: 12 }}>{t.registered} daftar</div></td>
                  <td className="muted">{new Date(t.created_at).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td>
                    <div className="acts" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {t.id !== current && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => act({ action: 'view', id: t.id }), `Kini melihat ${t.name}.`)}>Lihat</button>}
                      {!t.is_active && <button className="btn sm" disabled={busy} onClick={() => setAsk({
                        title: `Jadikan ${t.name} sesi aktif?`,
                        msg: `Pelajar ${active ? active.name : 'sesi lain'} tidak lagi boleh log masuk, dan sesi itu akan dikunci (boleh dibuka semula bila perlu). Hanya pelajar dalam senarai ${t.name} boleh log masuk.`,
                        ok: 'Jadikan aktif', run: () => act({ action: 'activate', id: t.id })
                      })}>Jadikan aktif</button>}
                      {!t.is_active && (t.locked
                        ? <button className="btn ghost sm" disabled={busy} onClick={() => run(() => act({ action: 'lock', id: t.id, locked: false }), `${t.name} dibuka kunci. Markah boleh diubah.`)}>🔓 Buka kunci</button>
                        : <button className="btn ghost sm" disabled={busy} onClick={() => run(() => act({ action: 'lock', id: t.id, locked: true }), `${t.name} dikunci.`)}>🔒 Kunci</button>)}
                      <button className="btn ghost sm" disabled={busy} onClick={() => setEdit({ id: t.id, name: t.name })}>Namakan semula</button>
                      {!t.is_active && t.students === 0 && <button className="btn danger sm" disabled={busy} onClick={() => setAsk({
                        title: `Padam ${t.name}?`, msg: 'Kandungan sesi ini (video, soalan, rubrik dan tetapan) akan dipadam. Tindakan ini tidak boleh dibatalkan.',
                        ok: 'Padam sesi', run: () => act({ action: 'delete', id: t.id })
                      })}>Padam</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <form className="card edit" onSubmit={e => {
          e.preventDefault();
          const src = terms.find(t => t.id === from);
          run(async () => { await act({ action: 'create', name, from }); setName(''); }, `Sesi baru dicipta dengan kandungan daripada ${src?.name}. Import senarai pelajar di tab Pelajar, kemudian tekan "Jadikan aktif".`);
        }}>
          <h2 style={{ fontSize: 24 }}>+ Sesi baru</h2>
          <label className="f">Nama sesi<input value={name} onChange={e => setName(e.target.value)} placeholder="cth: Sesi 1 2027/2028" maxLength={60} required /></label>
          <label className="f">Salin kandungan daripada<select value={from} onChange={e => setFrom(Number(e.target.value))}>
            {terms.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <div className="note" style={{ margin: 0 }}>
            <b>Disalin:</b> 14 minggu, video YouTube, soalan kuiz, tetapan tontonan &amp; cubaan kuiz, arahan dan rubrik Tunjuk Cara &amp; Mini Projek.<br />
            <b>Tidak disalin:</b> pelajar, tontonan, markah kuiz dan penghantaran video. Tarikh buka minggu dan tarikh akhir dikosongkan.
          </div>
          <button className="btn" disabled={busy}>Cipta sesi</button>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Sesi baru belum aktif. Selepas mencipta, anda akan melihat sesi baru itu: import pelajar dan semak kandungan dahulu, kemudian tekan <b>Jadikan aktif</b>.</p>
        </form>
      </div>
      {ask && <Confirm title={ask.title} msg={ask.msg} okText={ask.ok} onCancel={() => setAsk(null)}
        onOk={() => { const a = ask; setAsk(null); run(a.run, 'Selesai.'); }} />}
    </>
  );
}
