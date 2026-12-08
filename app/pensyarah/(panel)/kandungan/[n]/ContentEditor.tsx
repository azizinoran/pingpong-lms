'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmt, post } from '@/components/api';
import type { Question, Video, Week } from '@/lib/data';

const toSec = (s: string) => {
  const p = s.trim().split(':').map(Number);
  if (p.some(isNaN)) return 0;
  return p.reduce((t, x) => t * 60 + x, 0);
};

export default function ContentEditor({ week, videos, questions }: { week: Week; videos: Video[]; questions: Question[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(data: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg('');
    try { await post('/api/admin/content', data); setMsg(ok); router.refresh(); return true; }
    catch (e) { setMsg((e as Error).message); return false; }
    finally { setBusy(false); }
  }

  const total = videos.reduce((t, v) => t + v.duration_sec, 0);

  return (
    <>
      <div className="pagehead"><div><span className="chip">Minggu {week.n}</span><h1 style={{ marginTop: 6 }}>{week.title}</h1></div></div>
      {msg && <p className={/tidak|salah|ralat|kosong|pilih|sekurang/i.test(msg) ? 'err' : 'okmsg'} role="status">{msg}</p>}

      <section className="card" style={{ marginBottom: 16 }}>
        <h2>Maklumat minggu & kuiz</h2>
        <form className="edit" style={{ marginTop: 10 }} onSubmit={e => {
          e.preventDefault(); const f = new FormData(e.currentTarget);
          save({ action: 'saveWeek', n: week.n, title: f.get('title'), summary: f.get('summary'), quiz_count: f.get('count'), quiz_minutes: f.get('mins'), quiz_from: f.get('from'), opens_at: f.get('opens') }, 'Maklumat minggu disimpan.');
        }}>
          <label className="f">Tajuk<input name="title" defaultValue={week.title} required /></label>
          <label className="f">Ringkasan<textarea name="summary" defaultValue={week.summary} rows={2} style={{ minHeight: 70 }} /></label>
          <div className="row2">
            <label className="f">Bilangan soalan kuiz<input name="count" type="number" min={1} max={100} defaultValue={week.quiz_count} /></label>
            <label className="f">Had masa kuiz (minit)<input name="mins" type="number" min={1} max={180} defaultValue={week.quiz_minutes} /></label>
            <label className="f">Soalan diambil dari minggu<input name="from" defaultValue={week.quiz_from.join(', ')} placeholder="cth: 1, 2, 3" /></label>
            <label className="f">Tarikh dibuka (pilihan)<input name="opens" type="date" defaultValue={week.opens_at || ''} /></label>
          </div>
          <div><button className="btn" disabled={busy}>Simpan</button></div>
        </form>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h2>Video YouTube ({videos.length} · {Math.round(total / 60)} minit)</h2>
        <div className="edit" style={{ marginTop: 10 }}>
          {videos.map((v, i) => <VideoItem key={v.id} v={v} i={i} last={i === videos.length - 1} busy={busy} save={save} />)}
          <AddVideo week={week.n} busy={busy} save={save} />
        </div>
      </section>

      <section className="card">
        <h2>Bank soalan ({questions.filter(q => q.active).length} aktif)</h2>
        <p className="muted" style={{ margin: '4px 0 10px', fontSize: 14 }}>Soalan dipilih secara rawak untuk setiap pelajar. Tandakan jawapan betul dengan butang bulat.</p>
        <div className="edit">
          {questions.map((q, i) => <QuestionItem key={q.id} q={q} i={i} busy={busy} save={save} />)}
          <QuestionItem q={null} i={questions.length} busy={busy} save={save} week={week.n} />
        </div>
      </section>
    </>
  );
}

type SaveFn = (d: Record<string, unknown>, ok: string) => Promise<boolean>;

function VideoItem({ v, i, last, busy, save }: { v: Video; i: number; last: boolean; busy: boolean; save: SaveFn }) {
  const [edit, setEdit] = useState(false);
  if (!edit) {
    return (
      <div className="item" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto', alignItems: 'center' }}>
        <b className="num" style={{ fontSize: 22, color: 'var(--mute)' }}>{i + 1}</b>
        <div><b>{v.title}</b><div className="muted" style={{ fontSize: 14 }}>{v.channel} · {fmt(v.duration_sec)} · <a href={`https://www.youtube.com/watch?v=${v.youtube_id}`} target="_blank" rel="noopener noreferrer">{v.youtube_id} ↗</a></div></div>
        <div className="acts">
          <button className="btn ghost sm" disabled={busy || i === 0} aria-label="Naik" onClick={() => save({ action: 'moveVideo', id: v.id, week: v.week, dir: 'up' }, 'Susunan dikemas kini.')}>↑</button>
          <button className="btn ghost sm" disabled={busy || last} aria-label="Turun" onClick={() => save({ action: 'moveVideo', id: v.id, week: v.week, dir: 'down' }, 'Susunan dikemas kini.')}>↓</button>
          <button className="btn ghost sm" onClick={() => setEdit(true)}>Ubah</button>
        </div>
      </div>
    );
  }
  return <VideoForm init={v} busy={busy} onCancel={() => setEdit(false)}
    onSave={async d => { if (await save({ action: 'saveVideo', id: v.id, ...d }, 'Video disimpan.')) setEdit(false); }}
    onDelete={async () => { if (window.confirm('Padam video ini?')) await save({ action: 'deleteVideo', id: v.id }, 'Video dipadam.'); }} />;
}

function AddVideo({ week, busy, save }: { week: number; busy: boolean; save: SaveFn }) {
  const [open, setOpen] = useState(false);
  const [k, setK] = useState(0);
  if (!open) return <div><button className="btn ghost sm" onClick={() => setOpen(true)}>+ Tambah video</button></div>;
  return <VideoForm key={k} init={null} busy={busy} onCancel={() => setOpen(false)}
    onSave={async d => { if (await save({ action: 'saveVideo', week, ...d }, 'Video ditambah.')) { setK(x => x + 1); setOpen(false); } }} />;
}

function VideoForm({ init, busy, onSave, onCancel, onDelete }: {
  init: Video | null; busy: boolean; onSave: (d: Record<string, unknown>) => void; onCancel: () => void; onDelete?: () => void;
}) {
  return (
    <form className="item" onSubmit={e => {
      e.preventDefault(); const f = new FormData(e.currentTarget);
      onSave({ youtube: f.get('yt'), title: f.get('title'), channel: f.get('ch'), duration_sec: toSec(String(f.get('dur') || '0')) });
    }}>
      <label className="f">Pautan atau ID YouTube<input name="yt" required defaultValue={init ? `https://www.youtube.com/watch?v=${init.youtube_id}` : ''} placeholder="https://www.youtube.com/watch?v=..." /></label>
      <div className="row2">
        <label className="f">Tajuk<input name="title" defaultValue={init?.title || ''} /></label>
        <label className="f">Channel<input name="ch" defaultValue={init?.channel || ''} /></label>
        <label className="f">Tempoh (mm:ss)<input name="dur" defaultValue={init ? fmt(init.duration_sec) : ''} placeholder="8:30" /></label>
      </div>
      <div className="acts">
        <button className="btn sm" disabled={busy}>Simpan</button>
        <button type="button" className="btn ghost sm" onClick={onCancel}>Batal</button>
        {onDelete && <button type="button" className="btn danger sm" disabled={busy} onClick={onDelete} style={{ marginLeft: 'auto' }}>Padam</button>}
      </div>
    </form>
  );
}

function QuestionItem({ q, i, busy, save, week }: { q: Question | null; i: number; busy: boolean; save: SaveFn; week?: number }) {
  const [edit, setEdit] = useState(false);
  const [opts, setOpts] = useState<string[]>(q ? q.options : ['', '', '', '']);
  const [correct, setCorrect] = useState(q ? q.correct : 0);

  if (!edit) {
    if (!q) return <div><button className="btn ghost sm" onClick={() => setEdit(true)}>+ Tambah soalan</button></div>;
    return (
      <div className="item" style={{ opacity: q.active ? 1 : .55 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <b>{i + 1}. {q.text}</b>
          <div className="acts" style={{ flex: 'none' }}>{!q.active && <span className="chip">tidak aktif</span>}<button className="btn ghost sm" onClick={() => setEdit(true)}>Ubah</button></div>
        </div>
        <div className="muted" style={{ fontSize: 14 }}>{q.options.map((o, j) => <span key={j} style={j === q.correct ? { color: 'var(--ok)', fontWeight: 600 } : undefined}>{j ? ' · ' : ''}{j === q.correct ? '✓ ' : ''}{o}</span>)}</div>
      </div>
    );
  }
  return (
    <form className="item" onSubmit={async e => {
      e.preventDefault(); const f = new FormData(e.currentTarget);
      const ok = await save({ action: 'saveQuestion', id: q?.id, week, text: f.get('text'), options: opts, correct, active: f.get('active') === 'on' }, q ? 'Soalan disimpan.' : 'Soalan ditambah.');
      if (ok) { setEdit(false); if (!q) { setOpts(['', '', '', '']); setCorrect(0); } }
    }}>
      <label className="f">Soalan<textarea name="text" required defaultValue={q?.text || ''} rows={2} style={{ minHeight: 64 }} /></label>
      {opts.map((o, j) => (
        <div className="optrow" key={j}>
          <input type="radio" name="correct" checked={correct === j} onChange={() => setCorrect(j)} aria-label={`Jawapan betul: pilihan ${j + 1}`} />
          <input value={o} onChange={e => setOpts(opts.map((x, k) => k === j ? e.target.value : x))} placeholder={`Pilihan ${String.fromCharCode(65 + j)}`} />
        </div>
      ))}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input name="active" type="checkbox" defaultChecked={q ? q.active : true} style={{ width: 20, minHeight: 20 }} />Aktif (boleh keluar dalam kuiz)</label>
      <div className="acts">
        <button className="btn sm" disabled={busy}>Simpan</button>
        <button type="button" className="btn ghost sm" onClick={() => { setEdit(false); if (q) { setOpts(q.options); setCorrect(q.correct); } }}>Batal</button>
        {q && <button type="button" className="btn danger sm" disabled={busy} style={{ marginLeft: 'auto' }}
          onClick={async () => { if (window.confirm('Padam soalan ini? Lebih baik nyahaktifkan jika sudah pernah digunakan dalam kuiz.')) await save({ action: 'deleteQuestion', id: q.id }, 'Soalan dipadam.'); }}>Padam</button>}
      </div>
    </form>
  );
}
