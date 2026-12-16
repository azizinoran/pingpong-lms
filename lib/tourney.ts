/** Dikongsi klien & server: label dan logik undian pertandingan. */
export type Kind = 'single' | 'double' | 'mixed';
/** Had jantina kategori: all = terbuka, L = lelaki sahaja, P = perempuan sahaja. */
export type Gender = 'all' | 'L' | 'P';
export type Format = 'liga' | 'kalah';
export type TStatus = 'draf' | 'daftar' | 'undi' | 'main' | 'tamat';
export const KINDS: Kind[] = ['single', 'double', 'mixed'];
export const KIND_LABEL: Record<Kind, string> = { single: 'Perseorangan', double: 'Beregu', mixed: 'Campuran' };
export const STATUS_LABEL: Record<TStatus, string> = { draf: 'Draf', daftar: 'Pendaftaran dibuka', undi: 'Undian', main: 'Perlawanan', tamat: 'Selesai' };
export const LETTERS = 'ABCDEFGHIJKLMNOP'.split('');
export const ROUND_NAME: Record<number, string> = { 4: 'Separuh Akhir', 8: 'Suku Akhir', 16: 'Pusingan 16', 32: 'Pusingan 32', 64: 'Pusingan 64' };

export type Sex = 'L' | 'P';
export type Person = { id: string; nama: string; kumpulan: string; sex?: Sex | null };
export type Entry = { id: string; p1: Person; p2: Person | null; slot: string | null; drawn_at: string | null };
export type TEvent = { id: string; kind: Kind; gender: Gender; format: Format; groups: number; bracket: number; poolLeft: number; pool: string[]; entries: Entry[]; matches: Match[] };
export type Tour = { id: string; name: string; status: TStatus; multi: boolean; tables: number; minutes: number; created_at: string; events: TEvent[] };

/** Jantina daripada nama: BIN / A/L = lelaki, BINTI / A/P = perempuan (null jika tidak pasti). */
export function gender(nama: string): 'L' | 'P' | null {
  const n = ` ${nama.toUpperCase()} `;
  if (/\s(BINTI|BT\.?|A\/P)\s/.test(n)) return 'P';
  if (/\s(BIN|B\.|A\/L)\s/.test(n)) return 'L';
  return null;
}

/** Jantina berkesan: tetapan pensyarah (jika ada), jika tidak diteka daripada BIN/BINTI. */
export const sexOf = (nama: string, sex?: string | null): Sex | null => (sex === 'L' || sex === 'P') ? sex : gender(nama);

/** Semak pasangan Campuran: mesti seorang lelaki dan seorang perempuan (jika jantina diketahui). */
export function mixedOk(a: string, b: string, sa?: string | null, sb?: string | null) {
  const x = sexOf(a, sa), y = sexOf(b, sb);
  return !(x && y && x === y);
}

/** Kategori yang boleh dipilih pensyarah (ikut kategori rasmi pingpong). */
export const CATS: { kind: Kind; gender: Gender }[] = [
  { kind: 'single', gender: 'L' }, { kind: 'single', gender: 'P' },
  { kind: 'double', gender: 'L' }, { kind: 'double', gender: 'P' },
  { kind: 'mixed', gender: 'all' },
  { kind: 'single', gender: 'all' }, { kind: 'double', gender: 'all' }
];
export function catLabel(kind: Kind, g: Gender) {
  if (kind === 'mixed') return 'Campuran';
  return `${KIND_LABEL[kind]} ${g === 'L' ? 'Lelaki' : g === 'P' ? 'Wanita' : 'Terbuka'}`;
}
export const catKey = (kind: Kind, g: Gender) => `${kind}:${g}`;
/** Boleh pelajar ini menyertai kategori ini? (nama tanpa BIN/BINTI tidak disekat) */
export function eligible(g: Gender, nama: string, sex?: string | null) {
  if (g === 'all') return true;
  const x = sexOf(nama, sex);
  return !x || x === g;
}

/** Akaun ujian: no. matrik bermula UJI. Diasingkan daripada pelajar sebenar dalam pertandingan. */
export const isTest = (matrik: string) => /^UJI/i.test(matrik.trim());

export const entryName = (e: Entry) => e.p2 ? `${e.p1.nama} & ${e.p2.nama}` : e.p1.nama;
export const matchOf = (pos: number) => Math.ceil(pos / 2);

/* ---------- Perlawanan ---------- */
export type MStatus = 'tunggu' | 'sedia' | 'main' | 'selesai' | 'bye' | 'kosong';
export type Match = {
  id: string; event_id: string; round: number; num: number; grp: string | null;
  e1: string | null; e2: string | null; status: MStatus; table_no: number | null;
  umpire: { id: string; nama: string } | null; sets: [number, number][] | null; winner: string | null;
  walkover: boolean; seq: number; called_at: string | null; finished_at: string | null; scored_by: string | null;
};
export const BEST_OF = 3, POINTS = 11;

/** Semak skor set (best of 3, 11 mata, mesti menang dengan beza 2). Pulangkan 1/2 (pemenang) atau mesej ralat. */
export function checkSets(raw: unknown): { win: 1 | 2; sets: [number, number][] } | { error: string } {
  if (!Array.isArray(raw)) return { error: 'Skor tidak sah.' };
  const sets = raw.filter(x => Array.isArray(x) && (x[0] !== '' && x[0] != null) && (x[1] !== '' && x[1] != null))
    .map(x => [Math.round(Number(x[0])), Math.round(Number(x[1]))] as [number, number]);
  const need = Math.ceil(BEST_OF / 2);
  let a = 0, b = 0;
  for (let i = 0; i < sets.length; i++) {
    const [x, y] = sets[i];
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 99 || y > 99) return { error: `Set ${i + 1}: mata tidak sah.` };
    const hi = Math.max(x, y), lo = Math.min(x, y);
    if (hi < POINTS) return { error: `Set ${i + 1}: pemenang set perlu sekurang-kurangnya ${POINTS} mata.` };
    if (hi === POINTS && lo > POINTS - 2) return { error: `Set ${i + 1}: pada 10-10 set diteruskan sehingga beza 2 mata (cth. 12-10).` };
    if (hi > POINTS && hi - lo !== 2) return { error: `Set ${i + 1}: selepas 10-10, set tamat dengan beza tepat 2 mata (cth. 13-11).` };
    if (a === need || b === need) return { error: `Perlawanan sudah tamat selepas set ${i}. Buang set ${i + 1}.` };
    if (x > y) a++; else b++;
  }
  if (a < need && b < need) return { error: `Perlawanan belum tamat: pemenang perlu menang ${need} set (cth. 2-0 atau 2-1).` };
  return { win: a > b ? 1 : 2, sets };
}
export const setScore = (sets: [number, number][] | null) => {
  if (!sets) return null;
  const a = sets.filter(([x, y]) => x > y).length;
  return `${a}-${sets.length - a}`;
};

/** Nama pusingan kalah mati daripada bilangan peserta pusingan itu. */
export function roundName(bracket: number, round: number) {
  const size = bracket / 2 ** (round - 1);
  return size === 2 ? 'Akhir' : size === 4 ? 'Separuh Akhir' : size === 8 ? 'Suku Akhir' : `Pusingan ${size}`;
}
export const roundsOf = (bracket: number) => Math.round(Math.log2(bracket));

export type Row = { entry: Entry; p: number; w: number; l: number; sw: number; sl: number; pw: number; pl: number; pts: number };
/** Kedudukan liga: Menang 2 mata, Kalah 1 mata, kalah W/O 0 mata; kemudian beza set dan beza mata. */
export function standings(e: TEvent, grp: string): Row[] {
  const rows = new Map<string, Row>(e.entries.filter(x => x.slot === grp).map(x => [x.id, { entry: x, p: 0, w: 0, l: 0, sw: 0, sl: 0, pw: 0, pl: 0, pts: 0 }]));
  for (const m of e.matches) {
    if (m.grp !== grp || m.status !== 'selesai' || !m.e1 || !m.e2 || !m.winner) continue;
    const A = rows.get(m.e1), B = rows.get(m.e2);
    if (!A || !B) continue;
    A.p++; B.p++;
    const aw = m.winner === m.e1;
    (aw ? A : B).w++; (aw ? B : A).l++;
    (aw ? A : B).pts += 2; if (!m.walkover) (aw ? B : A).pts += 1;
    for (const [x, y] of m.sets || []) { A.pw += x; A.pl += y; B.pw += y; B.pl += x; if (x > y) { A.sw++; B.sl++; } else { B.sw++; A.sl++; } }
  }
  return [...rows.values()].sort((a, b) => b.pts - a.pts || (b.sw - b.sl) - (a.sw - a.sl) || (b.pw - b.pl) - (a.pw - a.pl) || a.entry.p1.nama.localeCompare(b.entry.p1.nama));
}
