'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';
import PasswordInput from '@/components/PasswordInput';

export default function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  return (
    <form key={mode} onSubmit={async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true); setErr('');
      try {
        await post('/api/auth/student', { mode, matrik: f.get('matrik'), password: f.get('password'), confirm: f.get('confirm') });
        router.replace('/pelajar'); router.refresh();
      } catch (x) { setErr((x as Error).message); setBusy(false); }
    }}>
      <div className="seg" role="tablist" aria-label="Pilihan">
        <button type="button" role="tab" aria-selected={!reg} className={!reg ? 'on' : ''} onClick={() => { setMode('login'); setErr(''); }}>Log masuk</button>
        <button type="button" role="tab" aria-selected={reg} className={reg ? 'on' : ''} onClick={() => { setMode('register'); setErr(''); }}>Daftar kali pertama</button>
      </div>
      <h1 style={{ fontSize: 34 }}>{reg ? 'Cipta akaun anda' : 'Masuk kelas pingpong'}</h1>
      <p className="muted" style={{ margin: 0 }}>{reg
        ? 'Hanya pelajar dalam senarai kelas boleh mendaftar. Gunakan no. matrik anda sendiri.'
        : '14 minggu · 1 jam video setiap minggu · kuiz selepas menonton'}</p>
      <label className="f">No. matrik<input name="matrik" required maxLength={30} autoComplete="username" style={{ textTransform: 'uppercase' }} /></label>
      <label className="f">{reg ? 'Cipta kata laluan (sekurang-kurangnya 6 aksara)' : 'Kata laluan'}
        <PasswordInput name="password" required minLength={reg ? 6 : 1} maxLength={72} autoComplete={reg ? 'new-password' : 'current-password'} /></label>
      {reg && <label className="f">Taip semula kata laluan<PasswordInput name="confirm" required maxLength={72} autoComplete="new-password" /></label>}
      <div className="err" role="alert">{err}</div>
      <button className="btn" disabled={busy}>{busy ? 'Sila tunggu…' : reg ? 'Daftar & masuk' : 'Masuk'}</button>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>{reg
        ? 'Sudah pernah daftar? Pilih "Log masuk".'
        : 'Kali pertama? Pilih "Daftar kali pertama". Lupa kata laluan? Minta pensyarah reset.'}</p>
    </form>
  );
}
