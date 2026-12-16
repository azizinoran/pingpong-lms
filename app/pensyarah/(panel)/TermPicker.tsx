'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/components/api';

/** Pilih sesi yang hendak dilihat (Markah, Pelajar, Kandungan dll ikut sesi ini). */
export default function TermPicker({ terms, current }: { terms: { id: number; name: string; is_active: boolean; locked: boolean }[]; current: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <label className="termpick">
      <span>Sesi</span>
      <select value={current} disabled={busy} aria-label="Pilih sesi pengajian untuk dilihat" onChange={async e => {
        setBusy(true);
        try { await post('/api/admin/terms', { action: 'view', id: Number(e.target.value) }); router.refresh(); }
        finally { setBusy(false); }
      }}>
        {terms.map(t => <option key={t.id} value={t.id}>{t.name}{t.is_active ? ' (aktif)' : t.locked ? ' 🔒' : ''}</option>)}
      </select>
    </label>
  );
}
