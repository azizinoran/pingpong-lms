import { body, handle, ok } from '@/lib/api';
import { requireStudent } from '@/lib/session';
import { startQuiz } from '@/lib/quiz';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireStudent();
    const { week } = await body<{ week?: number }>(req);
    return ok(await startQuiz(s.sid, Number(week)));
  });
}
