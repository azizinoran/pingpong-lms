import { Entry, Match, TEvent, Tour, LETTERS, catLabel, entryName, roundName, roundsOf, setScore, standings } from '@/lib/tourney';

export const entriesOf = (t: Tour) => new Map(t.events.flatMap(e => e.entries.map(x => [x.id, x] as [string, Entry])));
export const eventOf = (t: Tour) => new Map(t.events.map(e => [e.id, e]));
const hasMe = (x: Entry | undefined, me?: string) => !!(x && me && (x.p1.id === me || x.p2?.id === me));
const nm = (E: Map<string, Entry>, id: string | null) => (id && E.get(id) ? entryName(E.get(id)!) : '—');
const t2 = (d: Date) => d.toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });

export function matchLabel(t: Tour, m: Match) {
  const e = eventOf(t).get(m.event_id)!;
  return `${catLabel(e.kind, e.gender)} · ${e.format === 'liga' ? `Kumpulan ${m.grp} · Pusingan ${m.round}` : `${roundName(e.bracket, m.round)} · P${m.num}`}`;
}

/** Giliran: perlawanan yang sedia, ikut susunan panggilan, dengan anggaran masa. */
export function queueOf(t: Tour) {
  const q = t.events.flatMap(e => e.matches).filter(m => m.status === 'sedia').sort((a, b) => a.round - b.round || a.seq - b.seq);
  const now = Date.now();
  return q.map((m, i) => ({ m, pos: i + 1, eta: new Date(now + (Math.floor(i / Math.max(1, t.tables)) + 1) * t.minutes * 60000) }));
}

export function TableBoard({ t, me, big }: { t: Tour; me?: string; big?: boolean }) {
  const E = entriesOf(t);
  const live = t.events.flatMap(e => e.matches).filter(m => m.status === 'main');
  const n = Math.max(t.tables, ...live.map(m => m.table_no || 0));
  return (
    <div className={'tboard' + (big ? ' big' : '')}>
      {Array.from({ length: n }, (_, i) => i + 1).map(no => {
        const m = live.find(x => x.table_no === no);
        const mine = m && (hasMe(E.get(m.e1!), me) || hasMe(E.get(m.e2!), me) || m.umpire?.id === me);
        return (
          <div key={no} className={'tbl' + (m ? ' on' : '') + (mine ? ' me' : '') + (no > t.tables ? ' extra' : '')}>
            <div className="th">Meja {no}{no > t.tables && <small> (habiskan perlawanan ini)</small>}</div>
            {m ? <>
              <div className="tcat">{matchLabel(t, m)}</div>
              <div className="tvs"><span>{nm(E, m.e1)}</span><i>lawan</i><span>{nm(E, m.e2)}</span></div>
              <div className="tump">Umpire: <b>{m.umpire?.nama || 'belum ada'}</b>{m.called_at && <> · mula {t2(new Date(m.called_at))}</>}</div>
            </> : <div className="muted">Kosong</div>}
          </div>
        );
      })}
    </div>
  );
}

export function QueueList({ t, me, limit = 8 }: { t: Tour; me?: string; limit?: number }) {
  const E = entriesOf(t);
  const q = queueOf(t);
  if (!q.length) return <p className="muted" style={{ margin: 0 }}>Tiada perlawanan dalam giliran.</p>;
  return (
    <ol className="queue">
      {q.slice(0, limit).map(({ m, pos, eta }) => (
        <li key={m.id} className={hasMe(E.get(m.e1!), me) || hasMe(E.get(m.e2!), me) ? 'me' : ''}>
          <span className="qn">{pos}</span>
          <span><b>{nm(E, m.e1)}</b> lawan <b>{nm(E, m.e2)}</b><small>{matchLabel(t, m)}</small></span>
          <span className="muted qeta">~{t2(eta)}</span>
        </li>
      ))}
      {q.length > limit && <li className="muted" style={{ listStyle: 'none' }}>… dan {q.length - limit} lagi</li>}
    </ol>
  );
}

function Score({ m }: { m: Match }) {
  if (m.status === 'selesai') return <span className="sc">{m.walkover ? 'W/O' : setScore(m.sets)}{m.sets && <small>{m.sets.map(([a, b]) => `${a}-${b}`).join(', ')}</small>}</span>;
  if (m.status === 'main') return <span className="sc live">Meja {m.table_no}</span>;
  return <span className="sc muted">vs</span>;
}

export function LeagueView({ e, me, onMatch }: { e: TEvent; me?: string; onMatch?: (m: Match) => React.ReactNode }) {
  const E = new Map(e.entries.map(x => [x.id, x]));
  return (
    <div className="groups wide">
      {LETTERS.slice(0, e.groups).map(g => {
        const rows = standings(e, g);
        const ms = e.matches.filter(m => m.grp === g).sort((a, b) => a.round - b.round || a.num - b.num);
        if (!rows.length) return null;
        return (
          <div key={g} className="grp">
            <div className="gh">Kumpulan {g}<span>{ms.filter(m => m.status === 'selesai').length}/{ms.length} selesai</span></div>
            <table className="stand">
              <thead><tr><th>#</th><th>Peserta</th><th title="Main">M</th><th title="Menang">Mn</th><th title="Kalah">K</th><th title="Set menang-kalah">Set</th><th title="Mata kedudukan (menang 2, kalah 1)">Mata</th></tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={r.entry.id} className={hasMe(r.entry, me) ? 'me' : ''}>
                  <td>{i + 1}</td><td style={{ whiteSpace: 'normal' }}>{entryName(r.entry)}</td><td>{r.p}</td><td>{r.w}</td><td>{r.l}</td><td>{r.sw}-{r.sl}</td><td><b>{r.pts}</b></td>
                </tr>))}</tbody>
            </table>
            <ul className="mlist">
              {ms.map(m => (
                <li key={m.id} className={hasMe(E.get(m.e1!), me) || hasMe(E.get(m.e2!), me) ? 'me' : ''}>
                  <span className={m.winner === m.e1 ? 'win' : ''}>{nm(E as Map<string, Entry>, m.e1)}</span>
                  <Score m={m} />
                  <span className={m.winner === m.e2 ? 'win' : ''}>{nm(E as Map<string, Entry>, m.e2)}</span>
                  {onMatch?.(m)}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function KnockoutView({ e, me, onMatch }: { e: TEvent; me?: string; onMatch?: (m: Match) => React.ReactNode }) {
  const E = new Map(e.entries.map(x => [x.id, x]));
  const R = roundsOf(e.bracket);
  const fin = e.matches.find(m => m.round === R && (m.status === 'selesai' || m.status === 'bye'));
  return (
    <div>
      {fin?.winner && <div className="champ">🏆 Juara: <b>{nm(E, fin.winner)}</b></div>}
      <div className="ko">
        {Array.from({ length: R }, (_, i) => i + 1).map(r => (
          <div key={r} className="kor">
            <div className="korh">{roundName(e.bracket, r)}</div>
            {e.matches.filter(m => m.round === r).sort((a, b) => a.num - b.num).map(m => m.status === 'kosong' ? null : (
              <div key={m.id} className={'kom' + (hasMe(E.get(m.e1!), me) || hasMe(E.get(m.e2!), me) ? ' me' : '') + (m.status === 'main' ? ' live' : '')}>
                <div className={'kos' + (m.winner && m.winner === m.e1 ? ' win' : '')}>{m.e1 ? nm(E, m.e1) : m.status === 'bye' ? 'BYE' : <i className="muted">menunggu</i>}</div>
                <div className={'kos' + (m.winner && m.winner === m.e2 ? ' win' : '')}>{m.e2 ? nm(E, m.e2) : m.status === 'bye' ? 'BYE' : <i className="muted">menunggu</i>}</div>
                <div className="kofoot"><Score m={m} />{onMatch?.(m)}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
