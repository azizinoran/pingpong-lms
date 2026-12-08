'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import PasswordInput from '@/components/PasswordInput';

export default function AdminLoginForm() {
  const router = useRouter();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true); setErr('');
      try { await post('/api/auth/admin', { password: f.get('password') }); router.replace('/pensyarah'); router.refresh(); }
      catch (x) { setErr((x as Error).message); setBusy(false); }
    }}>
      <h1 style={{ fontSize: 34 }}>Papan pensyarah</h1>
      <label className="f">Kata laluan<PasswordInput name="password" required autoComplete="current-password" /></label>
      <div className="err" role="alert">{err}</div>
      <button className="btn" disabled={busy}>{busy ? 'Menyemak…' : 'Masuk'}</button>
    </form>
  );
}
