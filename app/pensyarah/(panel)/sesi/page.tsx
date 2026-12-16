import { db } from '@/lib/db';
import { adminTerm, getTerms } from '@/lib/term';
import TermsAdmin from './TermsAdmin';

export const dynamic = 'force-dynamic';

export default async function TermsPage() {
  const [terms, cur, counts] = await Promise.all([
    getTerms(), adminTerm(),
    db()<{ term_id: number; n: number; reg: number }[]>`select term_id, count(*)::int as n, count(password_hash)::int as reg from students group by term_id`
  ]);
  const C = Object.fromEntries(counts.map(c => [c.term_id, { n: c.n, reg: c.reg }]));
  return <TermsAdmin current={cur.id} terms={terms.map(t => ({ ...t, students: C[t.id]?.n || 0, registered: C[t.id]?.reg || 0 }))} />;
}
