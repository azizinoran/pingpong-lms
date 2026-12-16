import { body, handle, ok } from '@/lib/api';
import { requireActiveStudent } from '@/lib/term';
import { submitQuiz } from '@/lib/quiz';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireActiveStudent();
    const b = await body<{ week?: number; answers?: unknown[] }>(req);
    return ok(await submitQuiz(s.sid, Number(b.week), b.answers || [], s.tid));
  });
}
