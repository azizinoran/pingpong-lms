import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getQuestions, getVideos, getWeeks } from '@/lib/data';
import ContentEditor from './ContentEditor';

export const dynamic = 'force-dynamic';

export default async function EditWeek({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const w = (await getWeeks()).find(x => x.n === n);
  if (!w) notFound();
  const [videos, questions] = await Promise.all([getVideos(n), getQuestions(n)]);
  return (
    <>
      <Link className="back" href="/pensyarah/kandungan">← Semua minggu</Link>
      <ContentEditor week={w} videos={[...videos]} questions={[...questions]} />
    </>
  );
}
