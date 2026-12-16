/** Dikongsi klien & server: rubrik digital dan pautan video. */
export type Criterion = { id: string; title: string; desc: string; max: number; levels: string[]; domain?: string };
export type Rubric = { cls: string; criteria: Criterion[] };
export const LEVELS = ['Cemerlang', 'Sangat Baik', 'Baik', 'Sederhana', 'Lemah'];
export const ASSESSMENTS = ['tunjuk-cara', 'mini-projek'] as const;
export type AssessmentId = (typeof ASSESSMENTS)[number];

/** Julat markah setiap tahap: cth. max 20 → 17–20, 13–16, 9–12, 5–8, 1–4. */
export function bands(max: number) {
  const w = max / LEVELS.length;
  return LEVELS.map((name, i) => {
    const hi = Math.round(max - i * w), lo = Math.round(max - (i + 1) * w) + 1;
    return { name, hi, lo };
  });
}

export const rubricMax = (r: Rubric) => r.criteria.reduce((t, c) => t + c.max, 0);

export function validScores(r: Rubric, scores: Record<string, unknown>) {
  const out: Record<string, number> = {};
  for (const c of r.criteria) {
    const v = Number(scores?.[c.id]);
    if (!Number.isInteger(v) || v < 0 || v > c.max) return null;
    out[c.id] = v;
  }
  return out;
}

export type VideoRef = { kind: 'youtube' | 'drive' | 'link'; id?: string; url: string };

export function parseVideo(raw: string): VideoRef | null {
  const url = raw.trim();
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (yt) return { kind: 'youtube', id: yt[1], url };
  const dr = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})/);
  if (dr) return { kind: 'drive', id: dr[1], url };
  return { kind: 'link', url };
}

export function embedSrc(v: VideoRef) {
  if (v.kind === 'youtube') return `https://www.youtube-nocookie.com/embed/${v.id}?rel=0`;
  if (v.kind === 'drive') return `https://drive.google.com/file/d/${v.id}/preview`;
  return null;
}
