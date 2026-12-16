'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import AutoRefresh from '@/components/AutoRefresh';
import ScoreForm from '@/components/ScoreForm';
import { KnockoutView, LeagueView, QueueList, TableBoard, entriesOf, matchLabel, queueOf } from '@/components/MatchViews';
import { Tour, catLabel, entryName } from '@/lib/tourney';

const t2 = (d: Date) => d.toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });

export default function PlayView({ tour, me }: { tour: Tour; me: { id: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const E = entriesOf(tour);
  const all = tour.events.flatMap(e => e.matches);
  const mine = (id: string | null) => { const x = id ? E.get(id) : null; return !!x && (x.p1.id === me.id || x.p2?.id === me.id); };
  const duties = all.filter(m => m.status === 'main' && m.umpire?.id === me.id);
  const playing = all.find(m => m.status === 'main' && (mine(m.e1) || mine(m.e2)));
  const q = queueOf(tour);
  const next = q.find(x => mine(x.m.e1) || mine(x.m.e2));
  const myEntries = [...E.values()].filter(x => x.p1.id === me.id || x.p2?.id === me.id);
  const pending = all.some(m => (m.status === 'tunggu') && (mine(m.e1) || mine(m.e2)));
  const opp = (m: typeof all[0]) => entryName(E.get(mine(m.e1) ? m.e2! : m.e1!)!);

  async function act(data: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg(null);
    try { await post('/api/tournament', data); setMsg({ ok: true, t: ok }); router.refresh(); }
    catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {tour.status === 'main' && <AutoRefresh ms={15000} />}
      {msg && <p className={msg.ok ? 'okmsg' : 'err'} role="status" style={{ margin: 0 }}>{msg.t}</p>}

      {duties.map(m => (
        <div key={m.id} className="duty">
          <div><span className="chip go">Tugasan Umpire</span> <b style={{ fontSize: 20 }}>Meja {m.table_no}</b></div>
          <div className="muted" style={{ fontSize: 13 }}>{matchLabel(tour, m)}</div>
          <ScoreForm a={entryName(E.get(m.e1!)!)} b={entryName(E.get(m.e2!)!)} busy={busy}
            onSubmit={sets => act({ action: 'score', match: m.id, sets }, 'Keputusan direkod. Terima kasih, umpire!')}
            extra={<button type="button" className="btn ghost" disabled={busy} onClick={() => act({ action: 'decline', match: m.id }, 'Tugasan dipindahkan kepada umpire lain.')}>Saya tak dapat</button>} />
        </div>
      ))}

      {myEntries.length > 0 && tour.status === 'main' && (
        <div className="mybox" aria-live="polite">
          {playing ? <>
            <div>Perlawanan anda sekarang</div>
            <div className="big">Meja {playing.table_no}: lawan {opp(playing)}</div>
            <div style={{ opacity: .85 }}>{matchLabel(tour, playing)} · Umpire: {playing.umpire?.nama || 'akan ditentukan'}</div>
          </> : next ? <>
            <div>Perlawanan anda seterusnya</div>
            <div className="big">Giliran ke-{next.pos} · anggaran {t2(next.eta)}</div>
            <div style={{ opacity: .85 }}>Lawan {opp(next.m)} · {matchLabel(tour, next.m)}. Sila bersedia berhampiran meja.</div>
          </> : pending ? <>
            <div>Perlawanan anda seterusnya</div>
            <div className="big">Menunggu keputusan pusingan sebelumnya</div>
          </> : <>
            <div>Perlawanan anda</div>
            <div className="big">Tiada perlawanan berbaki</div>
            <div style={{ opacity: .85 }}>Anda mungkin dilantik sebagai umpire. Semak halaman ini dari semasa ke semasa.</div>
          </>}
        </div>
      )}

      {tour.status === 'main' && <>
        <section><h3 className="sub">Meja sekarang</h3><TableBoard t={tour} me={me.id} /></section>
        <section><h3 className="sub">Giliran seterusnya</h3><QueueList t={tour} me={me.id} limit={6} /></section>
      </>}

      {tour.events.map(e => (
        <section key={e.id} className="item" style={{ gap: 10 }}>
          <b style={{ fontSize: 20 }}>{catLabel(e.kind, e.gender)}</b>
          {e.format === 'liga' ? <LeagueView e={e} me={me.id} /> : <KnockoutView e={e} me={me.id} />}
        </section>
      ))}
    </div>
  );
}
