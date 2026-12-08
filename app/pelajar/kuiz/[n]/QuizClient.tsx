'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fmt, post } from '@/components/api';
import Confirm from '@/components/Confirm';

type Q = { q: string; o: string[] };
type Review = { q: string; o: string[]; a: number; c: number };
type Result = { score: number; total: number; pct: number; review: Review[]; tries: number; best: number; maxAttempts: number };

export default function QuizClient({ week, sid, title }: { week: number; sid: string; title: string }) {
  const router = useRouter();
  const akey = `pp:ans:${sid}:${week}`;
  const [qs, setQs] = useState<Q[] | null>(null);
  const [err, setErr] = useState('');
  const [ans, setAns] = useState<Record<number, number>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [att, setAtt] = useState<{ no: number; max: number } | null>(null);
  const ansRef = useRef(ans); ansRef.current = ans;
  const sent = useRef(false);
  const end = useRef(0);

  async function submit() {
    if (sent.current) return;
    sent.current = true; setBusy(true); setConfirm(false); setErr('');
    const list = (qs || []).map((_, i) => Number.isInteger(ansRef.current[i]) ? ansRef.current[i] : -1);
    try {
      const r = await post<Result>('/api/quiz/submit', { week, answers: list });
      try { localStorage.removeItem(akey); } catch { /* abaikan */ }
      setRes(r); window.scrollTo(0, 0);
    } catch (e) {
      const x = e as Error & { status?: number };
      if (x.status === 409) { router.refresh(); return; }
      sent.current = false; setBusy(false);
      setErr(x.message + ' — cuba tekan Hantar sekali lagi.');
    }
  }
  const submitRef = useRef(submit); submitRef.current = submit;

  useEffect(() => {
    try { setAns(JSON.parse(localStorage.getItem(akey) || '{}')); } catch { /* abaikan */ }
    post<{ started: number; minutes: number; questions: Q[]; now: number; attemptNo: number; maxAttempts: number }>('/api/quiz/start', { week })
      .then(r => {
        end.current = r.started + r.minutes * 60000 + (Date.now() - r.now);
        setAtt({ no: r.attemptNo, max: r.maxAttempts });
        setQs(r.questions);
      })
      .catch((e: Error) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!qs || res) return;
    const t = setInterval(() => {
      const l = (end.current - Date.now()) / 1000;
      setLeft(l);
      if (l <= 0) { clearInterval(t); submitRef.current(); }
    }, 1000);
    return () => clearInterval(t);
  }, [qs, res]);

  if (res) {
    return (
      <>
        <div className="score">
          <div style={{ opacity: .85 }}>Kuiz Minggu {week}</div>
          <div className="num">{res.score}/{res.total}</div>
          <div style={{ fontSize: 20 }}>{res.pct}% {res.pct >= 50 ? '— syabas!' : '— ulangkaji video minggu ini ya'}</div>
          <div style={{ marginTop: 8, opacity: .9 }}>Cubaan {res.tries}/{res.maxAttempts} · markah tertinggi minggu ini: <b>{res.best}%</b></div>
          <div style={{ marginTop: 16, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link className="btn" href="/pelajar">Ke senarai minggu</Link>
            {res.tries < res.maxAttempts && <a className="btn ghost" style={{ color: '#fff' }} href={`/pelajar/minggu/${week}`}>Ulang kaji &amp; cuba lagi ({res.maxAttempts - res.tries} cubaan lagi)</a>}
          </div>
        </div>
        <h2 style={{ fontSize: 28, margin: '6px 0 12px' }}>Semakan jawapan</h2>
        {res.review.map((x, i) => (
          <div className="q" key={i}>
            <h3>{i + 1}. {x.q}</h3>
            {x.o.map((o, j) => (
              <div key={j} className={'opt' + (j === x.c ? ' right' : j === x.a ? ' wrong' : '')}>
                <span>{j === x.c ? '✓ ' : j === x.a ? '✗ ' : ''}{o}</span>
              </div>
            ))}
          </div>
        ))}
      </>
    );
  }

  if (err && !qs) return (<><p className="err">{err}</p><Link className="back" href={`/pelajar/minggu/${week}`}>← Kembali</Link></>);
  if (!qs) return <p>Menyediakan soalan…</p>;

  const blank = qs.filter((_, i) => !Number.isInteger(ans[i])).length;
  return (
    <>
      <div className="quizbar">
        <div><b>Kuiz Minggu {week}: {title}</b><div style={{ fontSize: 14, opacity: .85 }}>{qs.length} soalan{att ? ` · cubaan ${att.no}/${att.max}` : ''}</div></div>
        <div className={'num' + (left !== null && left < 60 ? ' warn' : '')} aria-live="off">{left === null ? '--:--' : fmt(left)}</div>
      </div>
      <form onSubmit={e => { e.preventDefault(); setConfirm(true); }}>
        {qs.map((x, i) => (
          <fieldset className="q" key={i} style={{ border: '1.5px solid var(--line)' }}>
            <h3>{i + 1}. {x.q}</h3>
            {x.o.map((o, j) => (
              <label className="opt" key={j}>
                <input type="radio" name={'q' + i} checked={ans[i] === j} onChange={() => {
                  const n = { ...ansRef.current, [i]: j }; setAns(n);
                  try { localStorage.setItem(akey, JSON.stringify(n)); } catch { /* abaikan */ }
                }} />
                <span>{o}</span>
              </label>
            ))}
          </fieldset>
        ))}
        <div className="err" role="alert">{err}</div>
        <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Menghantar…' : 'Hantar jawapan'}</button>
      </form>
      {confirm && <Confirm title="Hantar jawapan?" okText="Hantar"
        msg={blank ? `${blank} soalan belum dijawab. Jawapan tidak boleh diubah selepas dihantar.` : 'Semua soalan sudah dijawab.'}
        onCancel={() => setConfirm(false)} onOk={submit} />}
    </>
  );
}
