import AssessmentAdmin from '../_penilaian/AssessmentAdmin';
export const dynamic = 'force-dynamic';
export default function Page({ searchParams }: { searchParams: Promise<{ s?: string; tab?: string }> }) {
  return <AssessmentAdmin id="mini-projek" sp={searchParams} />;
}
