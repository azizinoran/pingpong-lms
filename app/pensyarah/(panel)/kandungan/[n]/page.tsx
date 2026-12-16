import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getQuestions, getVideos, getWeeks } from '@/lib/data';
import ContentEditor from './ContentEditor';
import { adminTerm } from '@/lib/term';

export const dynamic = 'force-dynamic';

export default async function EditWeek({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const T = (await adminTerm()).id;
  const w = (await getWeeks(T)).find(x => x.n === n);
  if (!w) notFound();
  const [videos, questions] = await Promise.all([getVideos(T, n), getQuestions(T, n)]);
  return (
    <>
      <Link className="back" href="/pensyarah/kandungan">← Semua minggu</Link>
      <ContentEditor week={w} videos={[...videos]} questions={[...questions]} />
    </>
  );
}
