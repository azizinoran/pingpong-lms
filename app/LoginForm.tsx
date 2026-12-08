'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';

export default function LoginForm() {
  const router = useRouter();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true); setErr('');
      try {
        await post('/api/auth/student', { matrik: f.get('matrik'), pin: f.get('pin') });
        router.replace('/pelajar'); router.refresh();
      } catch (x) { setErr((x as Error).message); setBusy(false); }
    }}>
      <h1 style={{ fontSize: 34 }}>Masuk kelas pingpong</h1>
      <p className="muted" style={{ margin: 0 }}>14 minggu · 1 jam video setiap minggu · kuiz selepas menonton</p>
      <label className="f">No. matrik<input name="matrik" required maxLength={30} autoComplete="username" style={{ textTransform: 'uppercase' }} /></label>
      <label className="f">PIN (4 digit daripada pensyarah)<input name="pin" required maxLength={6} inputMode="numeric" autoComplete="current-password" type="password" /></label>
      <div className="err" role="alert">{err}</div>
      <button className="btn" disabled={busy}>{busy ? 'Menyemak…' : 'Masuk'}</button>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>Lupa PIN? Minta pensyarah reset PIN anda.</p>
    </form>
  );
}
