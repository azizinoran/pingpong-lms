'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Muat semula data halaman secara berkala (tanpa memuat semula seluruh halaman). Berhenti seketika semasa pengguna menaip. */
export default function AutoRefresh({ ms = 15000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      const a = document.activeElement;
      if (document.hidden || (a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName))) return;
      router.refresh();
    }, ms);
    return () => clearInterval(t);
  }, [ms, router]);
  return null;
}
