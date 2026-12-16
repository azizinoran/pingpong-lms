'use client';
import { bands, LEVELS, Rubric, rubricMax } from '@/lib/rubric';

/** Rubrik digital. Dengan onPick: klik markah untuk menilai. Tanpa onPick: paparan sahaja (dengan markah jika ada). */
export default function RubricTable({ rubric, scores, onPick, disabled }: {
  rubric: Rubric; scores?: Record<string, number> | null;
  onPick?: (id: string, v: number) => void; disabled?: boolean;
}) {
  const total = rubric.criteria.reduce((t, c) => t + (scores?.[c.id] ?? 0), 0);
  const done = rubric.criteria.every(c => scores?.[c.id] !== undefined);
  return (
    <div className="rubric">
      {rubric.criteria.map(c => {
        const bs = bands(c.max), val = scores?.[c.id];
        return (
          <fieldset key={c.id} className="crit" disabled={disabled}>
            <legend>
              <span className="cid">{c.id}</span>
              <span>{c.domain && <em className="cdom">{c.domain}</em>}<b>{c.title}</b>{c.desc && <small>{c.desc}</small>}</span>
              <span className={'cscore' + (val !== undefined ? ' on' : '')}>{val ?? '–'}<small>/{c.max}</small></span>
            </legend>
            <div className="levels">
              {bs.map((b, i) => {
                const on = val !== undefined && val >= b.lo && val <= b.hi;
                return (
                  <div key={i} className={'lvl l' + i + (on ? ' on' : '')}>
                    <div className="lh"><b>{LEVELS[i]}</b><span>{b.lo}–{b.hi}</span></div>
                    <p>{c.levels[i]}</p>
                    {onPick && (
                      <div className="nums" role="radiogroup" aria-label={`${c.title}: ${LEVELS[i]}`}>
                        {Array.from({ length: b.hi - b.lo + 1 }, (_, k) => b.hi - k).map(n => (
                          <button type="button" key={n} role="radio" aria-checked={val === n} className={val === n ? 'on' : ''} onClick={() => onPick(c.id, n)}>{n}</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      <div className="rtotal">
        <span>{rubric.cls ? `${rubric.cls} · ` : ''}Markah keseluruhan</span>
        <b>{done || !onPick ? total : '–'}<small> / {rubricMax(rubric)}</small></b>
      </div>
    </div>
  );
}
