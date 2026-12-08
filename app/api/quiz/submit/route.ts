import { body, handle, ok } from '@/lib/api';
import { requireStudent } from '@/lib/session';
import { submitQuiz } from '@/lib/quiz';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireStudent();
    const b = await body<{ week?: number; answers?: unknown[] }>(req);
    return ok(await submitQuiz(s.sid, Number(b.week), b.answers || []));
  });
}
