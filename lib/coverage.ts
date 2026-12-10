/** Dikongsi oleh klien dan server: jejak bahagian video yang telah ditonton (julat saat). */
export type Range = [number, number];
export type VideoState = { r?: Range[]; d?: number; x?: 1 };
export type VideosState = Record<string, VideoState>;

export function addRange(r: Range[], a: number, b: number): Range[] {
  const all = [...r, [a, b] as Range].sort((x, y) => x[0] - y[0]);
  const m: Range[] = [];
  for (const x of all) {
    const l = m[m.length - 1];
    if (l && x[0] <= l[1] + 1) l[1] = Math.max(l[1], x[1]);
    else m.push([x[0], x[1]]);
  }
  return m;
}

/** Saat pertama yang belum ditonton (untuk sambung dari bahagian yang tertinggal). */
export function firstGap(r?: Range[]) {
  const rs = r || [];
  if (!rs.length || rs[0][0] > 2) return 0;
  return rs[0][1] + 1;
}

export const covered = (r?: Range[]) => (r || []).reduce((t, x) => t + x[1] - x[0] + 1, 0);

export function coverageOf(st: VideoState | undefined, durationSec: number) {
  if (!st) return 0;
  if (st.x) return 1;
  const d = st.d || durationSec || 1;
  return Math.min(1, covered(st.r) / Math.max(1, d - 2));
}

/** Gabung dua rekod video (kesatuan julat). */
export function mergeVideos(a: VideosState, b: VideosState): VideosState {
  const out: VideosState = JSON.parse(JSON.stringify(a || {}));
  for (const [id, v] of Object.entries(b || {})) {
    if (!/^[\w-]{6,20}$/.test(id) || typeof v !== 'object' || !v) continue;
    const o = out[id] || (out[id] = { r: [] });
    for (const rr of Array.isArray(v.r) ? v.r.slice(0, 500) : []) {
      const x = Math.max(0, Math.floor(Number(rr?.[0]))), y = Math.floor(Number(rr?.[1]));
      if (Number.isFinite(x) && Number.isFinite(y) && y >= x && y < 20000) o.r = addRange(o.r || [], x, y);
    }
    if (v.d && Number(v.d) > 0 && Number(v.d) < 20000) o.d = Math.round(Number(v.d));
    if (v.x) o.x = 1;
  }
  return out;
}

export type Settings = { watch_percent: number; coverage: number; sequential: boolean; check_minutes: number; max_attempts: number };

/** Masa tonton minimum (saat) = peratus daripada jumlah masa video minggu itu, dibundarkan ke bawah ke minit penuh. */
export function requiredSeconds(videos: { duration_sec: number }[], watchPercent: number) {
  const total = videos.reduce((t, v) => t + (Number(v.duration_sec) || 0), 0);
  if (!total) return 0;
  return Math.max(60, Math.floor((total * watchPercent) / 100 / 60) * 60);
}

export function requirement(
  progress: { seconds: number; videos: VideosState } | undefined,
  videos: { youtube_id: string; duration_sec: number }[],
  s: Settings
) {
  const need = requiredSeconds(videos, s.watch_percent);
  const secs = progress?.seconds || 0;
  const covs = videos.map(v => coverageOf(progress?.videos?.[v.youtube_id], v.duration_sec));
  const timeOk = secs >= need;
  const vidOk = covs.every(c => c >= Number(s.coverage));
  return { need, secs, covs, timeOk, vidOk, ok: timeOk && vidOk };
}
