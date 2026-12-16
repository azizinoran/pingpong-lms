import { Entry, LETTERS, ROUND_NAME, TEvent, entryName } from '@/lib/tourney';

/** Keputusan undian: kumpulan liga atau carta kalah mati. `me` = id pelajar untuk diserlahkan. */
export default function DrawView({ e, me, started }: { e: TEvent; me?: string; started: boolean }) {
  const mine = (x?: Entry | null) => !!(x && me && (x.p1.id === me || x.p2?.id === me));
  const drawn = e.entries.filter(x => x.slot);
  const waiting = e.entries.length - drawn.length;

  if (e.format === 'liga') {
    const groups = LETTERS.slice(0, e.groups);
    return (
      <div>
        <p className="muted drawinfo">{drawn.length}/{e.entries.length} sudah diundi{waiting ? ` · ${waiting} menunggu undian` : ''}</p>
        <div className="groups">
          {groups.map(g => {
            const list = drawn.filter(x => x.slot === g);
            return (
              <div key={g} className="grp">
                <div className="gh">Kumpulan {g}<span>{list.length}</span></div>
                {list.length ? <ol>{list.map(x => <li key={x.id} className={mine(x) ? 'me' : ''}>{entryName(x)}<small>{[x.p1.kumpulan, x.p2?.kumpulan].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}</small></li>)}</ol>
                  : <p className="muted" style={{ margin: 0, fontSize: 13 }}>Belum ada</p>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const bySlot = new Map(drawn.map(x => [Number(x.slot), x]));
  const pool = new Set(e.pool.map(Number));
  const side = (pos: number) => {
    const x = bySlot.get(pos);
    if (x) return <div className={'side' + (mine(x) ? ' me' : '')}><b>{pos}</b>{entryName(x)}</div>;
    if (!started || pool.has(pos)) return <div className="side wait"><b>{pos}</b>Menunggu undian</div>;
    return <div className="side bye"><b>{pos}</b>BYE</div>;
  };
  return (
    <div>
      <p className="muted drawinfo">{ROUND_NAME[e.bracket] || `Pusingan ${e.bracket}`} · {drawn.length}/{e.entries.length} sudah diundi{waiting ? ` · ${waiting} menunggu undian` : ''}</p>
      <div className="bracket">
        {Array.from({ length: e.bracket / 2 }, (_, i) => i + 1).map(m => (
          started && [m * 2 - 1, m * 2].every(p => !bySlot.has(p) && !pool.has(p))
            ? <div key={m} className="match empty"><div className="mh">Perlawanan {m}</div><div className="side bye">Tiada perlawanan</div></div>
            : <div key={m} className={'match' + (mine(bySlot.get(m * 2 - 1)) || mine(bySlot.get(m * 2)) ? ' me' : '')}>
              <div className="mh">Perlawanan {m}</div>
              {side(m * 2 - 1)}{side(m * 2)}
            </div>
        ))}
      </div>
    </div>
  );
}
