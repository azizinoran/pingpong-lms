'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import Confirm from '@/components/Confirm';
import DrawView from '@/components/DrawView';
import PlayView from './PlayView';
import type { Invite } from '@/lib/tournament';
import { LETTERS, Person, ROUND_NAME, STATUS_LABEL, Sex, TEvent, Tour, catLabel, eligible, matchOf, sexOf } from '@/lib/tourney';

const fmt = (e: TEvent) => e.format === 'liga' ? (e.groups === 1 ? 'Liga · semua bertemu semua' : `Liga kumpulan · ${e.groups} kumpulan`) : `Kalah mati · ${ROUND_NAME[e.bracket] || 'Pusingan ' + e.bracket}`;
const slotText = (e: TEvent, slot: string) => e.format === 'liga' ? `Kumpulan ${slot}` : `Petak ${slot} · Perlawanan ${matchOf(Number(slot))}`;

export default function TourStudent({ tour, me, mates, invites }: {
  tour: Tour; me: { id: string; nama: string; sex: Sex | null }; mates: Person[]; invites: { incoming: Invite[]; outgoing: Invite[] };
}) {
  return (
    <section className="card tcard" style={{ marginBottom: 16 }}>
      <div className="evhead">
        <h2 style={{ fontSize: 28, margin: 0 }}>{tour.name}</h2>
        <span className={'chip ' + (tour.status === 'daftar' ? 'go' : tour.status === 'undi' ? 'ok' : '')}>{STATUS_LABEL[tour.status]}</span>
      </div>
      {tour.status === 'daftar' && <p className="muted" style={{ margin: 0 }}>Daftar dalam kategori yang anda mahu. Untuk Beregu dan Campuran, jemput seorang rakan sekelas. Rakan anda perlu log masuk dan menerima jemputan itu.</p>}
      {tour.status === 'main' && <p className="muted" style={{ margin: 0 }}>Perlawanan sedang berlangsung. Halaman ini dikemas kini secara automatik.</p>}
      {tour.status === 'undi' && <p className="muted" style={{ margin: 0 }}>Pendaftaran ditutup. Tekan <b>Undi</b> untuk mengetahui kedudukan anda.</p>}
      {(tour.status === 'main' || tour.status === 'tamat') ? <PlayView tour={tour} me={me} /> : <>
      {!tour.multi && <p className="note" style={{ margin: 0 }}>Setiap pelajar hanya boleh menyertai <b>satu kategori</b> dalam pertandingan ini.</p>}
      {!tour.events.some(e => eligible(e.gender, me.nama, me.sex)) && <p className="muted" style={{ margin: 0 }}>Tiada kategori dalam pertandingan ini yang dibuka untuk anda.</p>}
      {tour.events.filter(e => eligible(e.gender, me.nama, me.sex)).map(e => {
        const other = tour.multi ? null : tour.events.find(o => o.id !== e.id && o.entries.some(x => x.p1.id === me.id || x.p2?.id === me.id));
        const busyElsewhere = tour.multi ? new Set<string>() : new Set(tour.events.filter(o => o.id !== e.id).flatMap(o => o.entries.flatMap(x => [x.p1.id, x.p2?.id].filter(Boolean) as string[])));
        return <EventBox key={e.id} e={e} status={tour.status} me={me} mates={mates} invites={invites} other={other ? catLabel(other.kind, other.gender) : null} elsewhere={busyElsewhere} />;
      })}
      </>}
    </section>
  );
}

function EventBox({ e, status, me, mates, invites, other, elsewhere }: { e: TEvent; status: Tour['status']; me: { id: string; nama: string; sex: Sex | null }; mates: Person[]; invites: { incoming: Invite[]; outgoing: Invite[] }; other: string | null; elsewhere: Set<string> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [pick, setPick] = useState('');
  const [q, setQ] = useState('');
  const [spin, setSpin] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const mine = e.entries.find(x => x.p1.id === me.id || x.p2?.id === me.id);
  const partner = mine ? (mine.p1.id === me.id ? mine.p2 : mine.p1) : null;
  const inc = invites.incoming.filter(i => i.event_id === e.id);
  const out = invites.outgoing.find(i => i.event_id === e.id);
  const taken = useMemo(() => new Set(e.entries.flatMap(x => [x.p1.id, x.p2?.id].filter(Boolean) as string[])), [e.entries]);
  const myG = sexOf(me.nama, me.sex);
  const options = mates.filter(m => !taken.has(m.id) && !elsewhere.has(m.id) && eligible(e.gender, m.nama, m.sex) && (e.kind !== 'mixed' || !myG || !sexOf(m.nama, m.sex) || sexOf(m.nama, m.sex) !== myG))
    .filter(m => !q || (m.nama + ' ' + m.kumpulan).toLowerCase().includes(q.toLowerCase()));
  const full = e.format === 'kalah' && e.entries.length >= e.bracket;

  async function act(data: Record<string, unknown>) {
    setBusy(true); setErr('');
    try { const r = await post('/api/tournament', { event: e.id, ...data }); router.refresh(); return r; }
    catch (x) { setErr((x as Error).message); return null; }
    finally { setBusy(false); }
  }

  async function draw() {
    setBusy(true); setErr(''); setResult(null);
    const labels = e.format === 'liga' ? LETTERS.slice(0, e.groups).map(l => `Kumpulan ${l}`) : Array.from({ length: e.bracket }, (_, i) => `Petak ${i + 1}`);
    let k = 0; setSpin(labels[0]);
    const timer = setInterval(() => { k = (k + 1) % labels.length; setSpin(labels[Math.floor(Math.random() * labels.length)]); }, 90);
    try {
      const [r] = await Promise.all([post<{ slot: string }>('/api/tournament', { action: 'draw', event: e.id }), new Promise(res => setTimeout(res, 1800))]);
      setResult(slotText(e, r.slot));
      router.refresh();
    } catch (x) { setErr((x as Error).message); }
    finally { clearInterval(timer); setSpin(null); setBusy(false); }
  }

  return (
    <div className="item" style={{ gap: 10 }}>
      <div className="evhead">
        <div><b style={{ fontSize: 20 }}>{catLabel(e.kind, e.gender)}</b><div className="muted" style={{ fontSize: 13 }}>{fmt(e)} · {e.entries.length} penyertaan{e.format === 'kalah' ? ` / ${e.bracket}` : ''}</div></div>
        {mine && <span className="chip ok">{e.kind === 'single' ? 'Anda berdaftar' : 'Berpasangan'}</span>}
      </div>

      {mine ? (
        <>
          {partner && <p style={{ margin: 0 }}>Pasangan anda: <b>{partner.nama}</b> <span className="muted">({partner.kumpulan})</span></p>}
          {status === 'daftar' && <div><button className="btn ghost sm" disabled={busy} onClick={() => setAsk(true)}>Tarik diri</button></div>}
          {(status === 'undi' || status === 'tamat') && (
            spin ? <div className="reveal spin" aria-live="polite"><div>Mengundi…</div><div className="big">{spin}</div></div>
              : mine.slot ? <div className="reveal" aria-live="polite"><div>{result ? 'Keputusan undian anda' : 'Kedudukan anda'}</div><div className="big">{slotText(e, mine.slot)}</div></div>
                : status === 'undi' ? <div><button className="btn" style={{ fontSize: 20, padding: '14px 28px' }} disabled={busy} onClick={draw}>🎲 Undi</button>
                  {partner && <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>Anda atau pasangan anda boleh menekan Undi. Undian hanya sekali.</p>}</div>
                  : <p className="muted" style={{ margin: 0 }}>Anda belum diundi.</p>
          )}
        </>
      ) : status === 'daftar' && other ? (
        <p className="muted" style={{ margin: 0 }}>Anda sudah menyertai kategori <b>{other}</b>. Tarik diri daripada kategori itu dahulu jika mahu bermain dalam {catLabel(e.kind, e.gender)}.</p>
      ) : status === 'daftar' ? (
        e.kind === 'single' ? (
          <div><button className="btn" disabled={busy || full} onClick={() => act({ action: 'join' })}>{full ? 'Penuh' : `Daftar ${catLabel(e.kind, e.gender)}`}</button>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>Nama anda ({me.nama}) akan didaftarkan secara automatik.</p></div>
        ) : (
          <>
            {inc.length > 0 && <div style={{ display: 'grid', gap: 8 }}>
              <b>Jemputan untuk anda</b>
              {inc.map(i => (
                <div key={i.id} className="invite">
                  <span><b>{i.other.nama}</b> <span className="muted">({i.other.kumpulan})</span> mengajak anda menjadi pasangan {catLabel(e.kind, e.gender)}.</span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button className="btn sm" disabled={busy || full} onClick={() => act({ action: 'respond', request: i.id, accept: true })}>Terima</button>
                    <button className="btn ghost sm" disabled={busy} onClick={() => act({ action: 'respond', request: i.id, accept: false })}>Tolak</button>
                  </span>
                </div>
              ))}
            </div>}
            {out ? (
              <div className="invite">
                <span>Menunggu jawapan <b>{out.other.nama}</b>. Jemputan akan dipaparkan bila dia log masuk.</span>
                <button className="btn ghost sm" disabled={busy} onClick={() => act({ action: 'cancel', request: out.id })}>Batal jemputan</button>
              </div>
            ) : full ? <p className="muted" style={{ margin: 0 }}>Kategori ini sudah penuh.</p> : (
              <form style={{ display: 'grid', gap: 8 }} onSubmit={ev => { ev.preventDefault(); if (pick) act({ action: 'invite', to: pick }).then(r => { if (r) setPick(''); }); }}>
                <b>Cari pasangan beregu</b>
                <input value={q} onChange={ev => setQ(ev.target.value)} placeholder="Cari nama atau kumpulan" aria-label="Cari rakan" />
                <select value={pick} onChange={ev => setPick(ev.target.value)} aria-label="Pilih rakan" required>
                  <option value="">— Pilih rakan ({options.length}) —</option>
                  {options.map(m => <option key={m.id} value={m.id}>{m.nama} · {m.kumpulan}</option>)}
                </select>
                {e.kind === 'mixed' && <p className="muted" style={{ margin: 0, fontSize: 13 }}>Campuran: seorang lelaki dan seorang perempuan.</p>}
                <div><button className="btn" disabled={busy || !pick}>Hantar jemputan</button></div>
              </form>
            )}
          </>
        )
      ) : <p className="muted" style={{ margin: 0 }}>Anda tidak menyertai kategori ini.</p>}

      {err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}

      {status === 'daftar' && e.entries.length > 0 && (
        <details><summary>Senarai peserta ({e.entries.length})</summary>
          <ol style={{ margin: '8px 0 0', paddingLeft: 22, display: 'grid', gap: 3, fontSize: 14 }}>
            {e.entries.map(x => <li key={x.id}>{x.p1.nama}{x.p2 ? ` & ${x.p2.nama}` : ''}</li>)}
          </ol>
        </details>
      )}
      {(status === 'undi' || status === 'tamat') && <DrawView e={e} me={me.id} started />}

      {ask && <Confirm title={`Tarik diri daripada ${catLabel(e.kind, e.gender)}?`} msg={partner ? `Pasangan anda dengan ${partner.nama} akan dibubarkan.` : 'Anda boleh mendaftar semula selagi pendaftaran dibuka.'}
        okText="Tarik diri" onCancel={() => setAsk(false)} onOk={() => { setAsk(false); act({ action: 'leave' }); }} />}
    </div>
  );
}
