'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from './api';
import { parseVideo } from '@/lib/rubric';

export default function SubmitForm({ assessment, url, note }: { assessment: string; url: string; note: string }) {
  const router = useRouter();
  const [u, setU] = useState(url);
  const [n, setN] = useState(note);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const v = u ? parseVideo(u) : null;
  return (
    <form className="edit" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setMsg('');
      try { await post('/api/submission', { assessment, url: u, note: n }); setMsg('ok'); router.refresh(); }
      catch (x) { setMsg((x as Error).message); }
      finally { setBusy(false); }
    }}>
      <label className="f">Pautan video (YouTube atau Google Drive)
        <input value={u} onChange={e => setU(e.target.value)} required maxLength={500} placeholder="https://youtu.be/… atau https://drive.google.com/file/d/…" inputMode="url" />
      </label>
      {u && !v && <p className="err" style={{ margin: 0 }}>Pautan tidak sah. Salin pautan penuh yang bermula dengan https://</p>}
      {v?.kind === 'link' && <p className="muted" style={{ margin: 0, fontSize: 14 }}>Pautan ini bukan YouTube/Google Drive. Pensyarah perlu membukanya di tab lain.</p>}
      {v?.kind === 'drive' && <p className="muted" style={{ margin: 0, fontSize: 14 }}>Pastikan perkongsian Google Drive ditetapkan kepada <b>"Sesiapa yang ada pautan"</b>.</p>}
      <label className="f">Catatan kepada pensyarah (pilihan)<textarea value={n} onChange={e => setN(e.target.value)} maxLength={500} rows={3} style={{ minHeight: 80 }} /></label>
      <button className="btn" disabled={busy || !v}>{busy ? 'Menghantar…' : url ? 'Kemas kini pautan' : 'Hantar video'}</button>
      {msg && <p className={msg === 'ok' ? 'okmsg' : 'err'} role="status" style={{ margin: 0 }}>{msg === 'ok' ? 'Video berjaya dihantar. Pensyarah akan menilai melalui pautan ini.' : msg}</p>}
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>Anda boleh menukar pautan selagi tugasan belum dinilai.</p>
    </form>
  );
}
