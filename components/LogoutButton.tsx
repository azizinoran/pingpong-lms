'use client';
import { useRouter } from 'next/navigation';

export default function LogoutButton({ to = '/' }: { to?: string }) {
  const router = useRouter();
  return (
    <button className="btn ghost" onClick={async () => {
      window.dispatchEvent(new Event('pp-flush'));
      await fetch('/api/auth/logout', { method: 'POST' });
      router.replace(to); router.refresh();
    }}>Log keluar</button>
  );
}
