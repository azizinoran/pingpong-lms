import Link from 'next/link';
import { getSession } from '@/lib/session';
import { getAssessment, getSubmission } from '@/lib/assess';
import type { AssessmentId } from '@/lib/rubric';
import { rubricMax } from '@/lib/rubric';
import RubricTable from './RubricTable';
import VideoEmbed from './VideoEmbed';
import SubmitForm from './SubmitForm';
import { studentTerm } from '@/lib/term';

const dt = (s: string) => new Date(s).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' });
const dd = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' });

export default async function AssessmentStudent({ id }: { id: AssessmentId }) {
  const s = await getSession();
  if (s?.role !== 'student') return null;
  const t = await studentTerm(s.sid);
  if (!t?.is_active) return null;
  const a = await getAssessment(t.id, id);
  if (!a) return <div className="card" style={{marginTop:24}}><h2>Belum sedia</h2><p>Halaman ini belum tersedia. Sila cuba lagi kemudian.</p></div>;
  const sub = await getSubmission(id, s.sid);
  const graded = !!sub?.graded_at;
  const max = rubricMax(a.rubric);

  return (
    <>
      <Link className="back" href="/pelajar">← Laman utama</Link>
      <div className="wkhead">
        <span className="chip">{a.rubric.cls || 'Penilaian video'} · /{max}</span>
        <h1>{a.title}</h1>
        {a.due_at && <p className="muted" style={{ margin: '6px 0 0' }}>Tarikh akhir: <b>{dd(a.due_at)}</b></p>}
      </div>

      <div className="layout">
        <div style={{ display: 'grid', gap: 16 }}>
          {graded && sub ? (
            <div className="score">
              <div style={{ opacity: .85 }}>Markah {a.title}</div>
              <div className="num">{sub.total}/{sub.max_total}</div>
              <div>Dinilai pada {dt(sub.graded_at!)}</div>
            </div>
          ) : null}
          {sub ? <VideoEmbed url={sub.video_url} title={`Video ${a.title}`} /> : (
            <div className="card"><p style={{ margin: 0 }}>Anda belum menghantar video. Tampal pautan video anda di panel sebelah.</p></div>
          )}
          {graded && sub?.comment && <div className="card"><h2 style={{ fontSize: 22 }}>Komen pensyarah</h2><p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{sub.comment}</p></div>}
          <section>
            <h2 style={{ fontSize: 26, margin: '6px 0 10px' }}>{graded ? 'Pecahan markah' : 'Rubrik penilaian'}</h2>
            <RubricTable rubric={a.rubric} scores={graded ? sub?.scores : null} />
          </section>
        </div>

        <aside className="card panel">
          <h2 style={{ fontSize: 24 }}>Hantar video</h2>
          <p className="muted" style={{ margin: '6px 0 12px', whiteSpace: 'pre-wrap' }}>{a.instructions}</p>
          {graded ? (
            <p className="okmsg">Tugasan ini sudah dinilai. Hubungi pensyarah jika perlu menghantar semula.</p>
          ) : !a.is_open ? (
            <p className="err">Penghantaran {a.title} belum dibuka atau sudah ditutup.</p>
          ) : (
            <SubmitForm assessment={id} url={sub?.video_url || ''} note={sub?.note || ''} />
          )}
          {sub && <p className="note">{graded ? 'Dihantar' : 'Kali terakhir dihantar'}: {dt(sub.submitted_at)}{a.due_at && !graded && sub.submitted_at.slice(0, 10) > a.due_at ? ' (lewat)' : ''}</p>}
        </aside>
      </div>
    </>
  );
}
