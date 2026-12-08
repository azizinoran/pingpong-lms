/** Panggilan API dari klien. */
export async function post<T = any>(url: string, data: unknown, keepalive = false): Promise<T> {
  const res = await fetch(url, {
    method: 'POST', keepalive,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  let j: any = {};
  try { j = await res.json(); } catch { /* bukan JSON */ }
  if (!res.ok || !j.ok) {
    const e = new Error(j.error || `Ralat ${res.status}`) as Error & { status?: number };
    e.status = res.status;
    throw e;
  }
  return j as T;
}

export const fmt = (s: number) => {
  s = Math.max(0, Math.floor(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
