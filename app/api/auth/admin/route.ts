import { timingSafeEqual, createHash } from 'crypto';
import { body, handle, ok } from '@/lib/api';
import { HttpError, setSession } from '@/lib/session';

const h = (s: string) => createHash('sha256').update(s).digest();

export async function POST(req: Request) {
  return handle(async () => {
    const { password } = await body<{ password?: string }>(req);
    const real = process.env.ADMIN_PASSWORD || '';
    if (!real) throw new HttpError(500, 'ADMIN_PASSWORD belum ditetapkan di Vercel.');
    await new Promise(r => setTimeout(r, 400));
    if (!timingSafeEqual(h(String(password ?? '')), h(real))) throw new HttpError(401, 'Kata laluan salah.');
    await setSession({ role: 'admin' }, 12);
    return ok();
  });
}
