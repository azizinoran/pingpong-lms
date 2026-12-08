import 'server-only';
import { NextResponse } from 'next/server';
import { HttpError } from './session';

export function ok(data: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: true, ...data });
}

export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    const msg = e instanceof Error ? e.message : 'Ralat pelayan';
    if (status === 500) console.error(e);
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, 'Permintaan tidak sah'); }
}

export const normMatrik = (x: unknown) => String(x ?? '').trim().toUpperCase().replace(/\s+/g, '');
