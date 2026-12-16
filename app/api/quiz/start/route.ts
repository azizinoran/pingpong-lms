import { body, handle, ok } from '@/lib/api';
import { requireActiveStudent } from '@/lib/term';
import { startQuiz } from '@/lib/quiz';

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireActiveStudent();
    const { week } = await body<{ week?: number }>(req);
    return ok(await startQuiz(s.sid, Number(week), s.tid));
  });
}
