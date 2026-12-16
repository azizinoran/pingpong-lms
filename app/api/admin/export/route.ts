import { handle } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { getAllData } from '@/lib/data';
import { adminTerm } from '@/lib/term';

const cell = (x: unknown) => '"' + String(x ?? '').replace(/"/g, '""') + '"';

export async function GET() {
  return handle(async () => {
    await requireAdmin();
    const t = await adminTerm();
    const d = await getAllData(t.id);
    const head = ['Nama', 'Matrik', 'Kumpulan', 'Log masuk terakhir'];
    d.weeks.forEach(w => head.push(`M${w.n} minit`, `M${w.n} kuiz %`));
    head.push('Jumlah minit', 'Purata kuiz %');
    const lines = [head.map(cell).join(',')];
    for (const s of d.students) {
      const pr = d.progress.filter(p => p.student_id === s.id);
      const at = d.attempts.filter(a => a.student_id === s.id);
      const row: unknown[] = [s.nama, s.matrik, s.kumpulan, s.last_login ? new Date(s.last_login).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur' }) : 'Belum'];
      d.weeks.forEach(w => {
        row.push(Math.floor((pr.find(p => p.week === w.n)?.seconds || 0) / 60));
        const a = at.find(x => x.week === w.n); row.push(a ? a.pct : '');
      });
      row.push(Math.floor(pr.reduce((t, p) => t + p.seconds, 0) / 60));
      row.push(at.length ? Math.round(at.reduce((t, a) => t + a.pct, 0) / at.length) : '');
      lines.push(row.map(cell).join(','));
    }
    return new Response('﻿' + lines.join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="pingpong-lms-${t.name.replace(/[^\w-]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv"`
      }
    });
  });
}
