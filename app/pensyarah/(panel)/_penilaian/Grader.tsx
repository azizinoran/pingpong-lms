'use client';
import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { post } from '@/components/api';
import RubricTable from '@/components/RubricTable';
import VideoEmbed from '@/components/VideoEmbed';
import { Criterion, LEVELS, Rubric, rubricMax } from '@/lib/rubric';
import type { Assessment, Submission } from '@/lib/assess';

type St = { id: string; nama: string; matrik: string; kumpulan: string };
type Filter = 'semua' | 'perlu' | 'dinilai' | 'belum';
const dt = (s: string) => new Date(s).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Grader({ a, subs, students, initial, tab }: { a: Assessment; subs: Submission[]; students: St[]; initial: string; tab: 'nilai' | 'tetapan' }) {
  const router = useRouter(), path = usePathname();
  const S = useMemo(() => new Map(subs.map(x => [x.student_id, x])), [subs]);
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState('');
  const [filter, setFilter] = useState<Filter>('perlu');
  const [sel, setSel] = useState(initial);
  const max = rubricMax(a.rubric);
  const nSub = subs.length, nGraded = subs.filter(x => x.graded_at).length;
  const groups = [...new Set(students.map(s => s.kumpulan).filter(Boolean))].sort();
  const status = (id: string) => { const x = S.get(id); return !x ? 'belum' : x.graded_at ? 'dinilai' : 'perlu'; };
  const list = students.filter(s => (!grp || s.kumpulan === grp)
    && (filter === 'semua' || status(s.id) === filter)
    && (!q || (s.nama + ' ' + s.matrik).toLowerCase().includes(q.toLowerCase())));

  function go(id: string) {
    setSel(id);
    router.replace(`${path}?s=${id}`, { scroll: false });
  }
  const setTab = (t: string) => router.replace(`${path}?tab=${t}${sel ? '&s=' + sel : ''}`, { scroll: false });

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>{a.title}</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            {nSub}/{students.length} pelajar menghantar · {nGraded} dinilai · {nSub - nGraded} menunggu penilaian · rubrik {a.rubric.cls} /{max}
            {!a.is_open && <span className="chip bad" style={{ marginLeft: 8 }}>Penghantaran ditutup</span>}
          </p>
        </div>
        <div className="seg" style={{ width: 300 }} role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'nilai'} className={tab === 'nilai' ? 'on' : ''} onClick={() => setTab('nilai')}>Nilai video</button>
          <button type="button" role="tab" aria-selected={tab === 'tetapan'} className={tab === 'tetapan' ? 'on' : ''} onClick={() => setTab('tetapan')}>Tetapan & rubrik</button>
        </div>
      </div>

      {tab === 'tetapan' ? <Settings a={a} graded={nGraded} /> : (
        <div className="gradewrap">
          <aside className="card stulist">
            <div className="edit">
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Cari nama / matrik" aria-label="Cari pelajar" />
              <div className="row2">
                <select value={filter} onChange={e => setFilter(e.target.value as Filter)} aria-label="Tapis status">
                  <option value="perlu">Perlu dinilai ({nSub - nGraded})</option>
                  <option value="dinilai">Sudah dinilai ({nGraded})</option>
                  <option value="belum">Belum hantar ({students.length - nSub})</option>
                  <option value="semua">Semua ({students.length})</option>
                </select>
                {groups.length > 0 && <select value={grp} onChange={e => setGrp(e.target.value)} aria-label="Kumpulan"><option value="">Semua kumpulan</option>{groups.map(g => <option key={g}>{g}</option>)}</select>}
              </div>
            </div>
            <ul className="stus">
              {list.map(s => {
                const x = S.get(s.id), st = status(s.id);
                return (
                  <li key={s.id}>
                    <button className={sel === s.id ? 'on' : ''} onClick={() => go(s.id)}>
                      <span><b>{s.nama}</b><small>{s.matrik}{s.kumpulan ? ' · ' + s.kumpulan : ''}</small></span>
                      {st === 'dinilai' ? <span className="chip ok">{x!.total}/{x!.max_total}</span>
                        : st === 'perlu' ? <span className="chip go">Nilai</span> : <span className="chip">Belum</span>}
                    </button>
                  </li>
                );
              })}
              {!list.length && <li className="muted" style={{ padding: 12 }}>Tiada pelajar dalam tapisan ini.</li>}
            </ul>
          </aside>
          <section>
            {sel && students.find(s => s.id === sel)
              ? <Panel key={sel + (S.get(sel)?.graded_at || '') + (S.get(sel)?.submitted_at || '')} a={a} st={students.find(s => s.id === sel)!} sub={S.get(sel) || null}
                  next={() => {
                    const order = students.filter(s => status(s.id) === 'perlu' && s.id !== sel && (!grp || s.kumpulan === grp));
                    if (order[0]) go(order[0].id);
                  }} />
              : <div className="card"><h2 style={{ fontSize: 24 }}>Pilih pelajar</h2><p className="muted" style={{ margin: '6px 0 0' }}>Pilih nama di senarai untuk menonton video dan menilai dengan rubrik.</p></div>}
          </section>
        </div>
      )}
    </>
  );
}

function Panel({ a, st, sub, next }: { a: Assessment; st: St; sub: Submission | null; next: () => void }) {
  const router = useRouter();
  const [scores, setScores] = useState<Record<string, number>>(sub?.scores || {});
  const [comment, setComment] = useState(sub?.comment || '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const complete = a.rubric.criteria.every(c => scores[c.id] !== undefined);
  const total = a.rubric.criteria.reduce((t, c) => t + (scores[c.id] ?? 0), 0);

  async function act(data: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg('');
    try { await post('/api/admin/assessment', { assessment: a.id, student_id: st.id, ...data }); setMsg(ok); router.refresh(); return true; }
    catch (e) { setMsg((e as Error).message); return false; }
    finally { setBusy(false); }
  }

  if (!sub) return (
    <div className="card">
      <h2 style={{ fontSize: 26 }}>{st.nama}</h2>
      <p className="muted" style={{ margin: '4px 0 0' }}>{st.matrik}{st.kumpulan ? ' · ' + st.kumpulan : ''}</p>
      <p style={{ marginTop: 14 }}>Pelajar ini belum menghantar pautan video {a.title}.</p>
    </div>
  );

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="pagehead" style={{ margin: 0 }}>
        <div>
          <h2 style={{ fontSize: 28 }}>{st.nama}</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>{st.matrik}{st.kumpulan ? ' · ' + st.kumpulan : ''} · dihantar {dt(sub.submitted_at)}
            {a.due_at && sub.submitted_at.slice(0, 10) > a.due_at && <span className="chip bad" style={{ marginLeft: 6 }}>lewat</span>}
            {sub.graded_at && <span className="chip ok" style={{ marginLeft: 6 }}>dinilai {dt(sub.graded_at)}</span>}</p>
        </div>
      </div>
      <VideoEmbed url={sub.video_url} title={`${a.title}: ${st.nama}`} />
      {sub.note && <div className="card" style={{ padding: 12 }}><b>Catatan pelajar:</b> <span style={{ whiteSpace: 'pre-wrap' }}>{sub.note}</span></div>}

      <h2 style={{ fontSize: 26, margin: '4px 0 0' }}>Rubrik: klik markah</h2>
      <RubricTable rubric={a.rubric} scores={scores} onPick={(id, v) => setScores(s => ({ ...s, [id]: v }))} />
      <label className="f">Komen kepada pelajar (pilihan)<textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} maxLength={2000} style={{ minHeight: 80 }} /></label>
      {msg && <p className={/disimpan|dibuka|dipadam/.test(msg) ? 'okmsg' : 'err'} role="status" style={{ margin: 0 }}>{msg}</p>}
      <div className="tools" style={{ margin: 0 }}>
        <button className="btn" disabled={busy || !complete} onClick={() => act({ action: 'grade', scores, comment }, `Markah ${total}/${rubricMax(a.rubric)} disimpan.`)}>Simpan markah</button>
        <button className="btn ghost" disabled={busy || !complete} onClick={async () => { if (await act({ action: 'grade', scores, comment }, `Markah ${total}/${rubricMax(a.rubric)} disimpan.`)) next(); }}>Simpan & pelajar seterusnya →</button>
        {!complete && <span className="muted" style={{ fontSize: 14 }}>Pilih markah bagi semua {a.rubric.criteria.length} kriteria.</span>}
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {sub.graded_at && <button className="btn ghost sm" disabled={busy} onClick={() => act({ action: 'reopen' }, 'Penghantaran dibuka semula: pelajar boleh menukar pautan video. Markah lama kekal sehingga dinilai semula.')}>Benarkan hantar semula</button>}
          <button className="btn danger sm" disabled={busy} onClick={() => { if (window.confirm(`Padam penghantaran ${st.nama}? Pautan video dan markah akan dipadam.`)) act({ action: 'delete' }, 'Penghantaran dipadam.'); }}>Padam penghantaran</button>
        </span>
      </div>
    </div>
  );
}

function Settings({ a, graded }: { a: Assessment; graded: number }) {
  const router = useRouter();
  const [crit, setCrit] = useState<Criterion[]>(a.rubric.criteria);
  const [cls, setCls] = useState(a.rubric.cls);
  const [instr, setInstr] = useState(a.instructions);
  const [open, setOpen] = useState(a.is_open);
  const [due, setDue] = useState(a.due_at || '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCrit(a.rubric.criteria); }, [a.rubric]);
  const upd = (i: number, p: Partial<Criterion>) => setCrit(c => c.map((x, k) => k === i ? { ...x, ...p } : x));
  const total = crit.reduce((t, c) => t + (Number(c.max) || 0), 0);
  const preview: Rubric = { cls, criteria: crit.map((c, i) => ({ ...c, id: String.fromCharCode(65 + i), max: Number(c.max) || 5 })) };

  return (
    <div className="grid2" style={{ marginTop: 0 }}>
      <form className="card edit" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setMsg('');
        try {
          await post('/api/admin/assessment', { action: 'settings', assessment: a.id, instructions: instr, is_open: open, due_at: due, cls, criteria: crit });
          setMsg('Tetapan disimpan.'); router.refresh();
        } catch (x) { setMsg((x as Error).message); } finally { setBusy(false); }
      }}>
        <h2 style={{ fontSize: 24 }}>Tetapan {a.title}</h2>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={open} onChange={e => setOpen(e.target.checked)} style={{ width: 20, minHeight: 20 }} />Buka penghantaran kepada pelajar</label>
        <div className="row2">
          <label className="f">Tarikh akhir (pilihan)<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
          <label className="f">Kod CLS / domain<input value={cls} onChange={e => setCls(e.target.value)} maxLength={40} placeholder="cth: CLS3A" /></label>
        </div>
        <label className="f">Arahan kepada pelajar<textarea value={instr} onChange={e => setInstr(e.target.value)} rows={4} maxLength={3000} /></label>

        <h2 style={{ fontSize: 22, marginTop: 8 }}>Kriteria rubrik · jumlah /{total}</h2>
        {graded > 0 && <p className="muted" style={{ margin: 0, fontSize: 14 }}>⚠️ {graded} penghantaran sudah dinilai. Markah mereka kekal; perubahan rubrik hanya digunakan untuk penilaian seterusnya.</p>}
        {crit.map((c, i) => (
          <div className="item" key={i}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <b>Kriteria {String.fromCharCode(65 + i)}</b>
              <button type="button" className="btn danger sm" disabled={crit.length <= 1} onClick={() => setCrit(cs => cs.filter((_, k) => k !== i))}>Buang</button>
            </div>
            <div className="row2">
              <label className="f">Tajuk<input value={c.title} onChange={e => upd(i, { title: e.target.value })} required maxLength={120} /></label>
              <label className="f">Markah penuh<select value={c.max} onChange={e => upd(i, { max: Number(e.target.value) })}>
                {Array.from({ length: 20 }, (_, k) => (k + 1) * 5).map(n => <option key={n} value={n}>{n}</option>)}</select></label>
            </div>
            <label className="f">Atribut / kluster CLS (pilihan)<input value={c.domain || ''} onChange={e => upd(i, { domain: e.target.value })} maxLength={80} placeholder="cth: CLS3d Kepimpinan" /></label>
            <label className="f">Penerangan<input value={c.desc} onChange={e => upd(i, { desc: e.target.value })} maxLength={400} /></label>
            {LEVELS.map((L, k) => (
              <label className="f" key={k} style={{ fontWeight: 500, fontSize: 14 }}>{L}
                <input value={c.levels[k] || ''} onChange={e => { const lv = [...c.levels]; lv[k] = e.target.value; upd(i, { levels: lv }); }} maxLength={400} />
              </label>
            ))}
          </div>
        ))}
        <div><button type="button" className="btn ghost sm" disabled={crit.length >= 12}
          onClick={() => setCrit(cs => [...cs, { id: '', title: '', desc: '', max: 10, levels: ['', '', '', '', ''] }])}>+ Tambah kriteria</button></div>
        <button className="btn" disabled={busy}>Simpan tetapan</button>
        {msg && <p className={msg === 'Tetapan disimpan.' ? 'okmsg' : 'err'} role="status" style={{ margin: 0 }}>{msg}</p>}
      </form>
      <section>
        <h2 style={{ fontSize: 24, marginBottom: 10 }}>Pratonton rubrik</h2>
        <RubricTable rubric={preview} />
      </section>
    </div>
  );
}
