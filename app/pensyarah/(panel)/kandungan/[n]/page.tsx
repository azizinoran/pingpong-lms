import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, must } from '@/lib/db';
import { getVideos, getWeeks, Question } from '@/lib/data';
import ContentEditor from './ContentEditor';

export const dynamic = 'force-dynamic';

export default async function EditWeek({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const w = (await getWeeks()).find(x => x.n === n);
  if (!w) notFound();
  const [videos, qs] = await Promise.all([getVideos(n), db().from('questions').select('*').eq('week', n).order('created_at')]);
  return (
    <>
      <Link className="back" href="/pensyarah/kandungan">← Semua minggu</Link>
      <ContentEditor week={w} videos={videos} questions={must(qs) as Question[]} />
    </>
  );
}
