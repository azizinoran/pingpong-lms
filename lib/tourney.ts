/** Dikongsi klien & server: label dan logik undian pertandingan. */
export type Kind = 'single' | 'double' | 'mixed';
/** Had jantina kategori: all = terbuka, L = lelaki sahaja, P = perempuan sahaja. */
export type Gender = 'all' | 'L' | 'P';
export type Format = 'liga' | 'kalah';
export type TStatus = 'draf' | 'daftar' | 'undi' | 'tamat';
export const KINDS: Kind[] = ['single', 'double', 'mixed'];
export const KIND_LABEL: Record<Kind, string> = { single: 'Perseorangan', double: 'Beregu', mixed: 'Campuran' };
export const STATUS_LABEL: Record<TStatus, string> = { draf: 'Draf', daftar: 'Pendaftaran dibuka', undi: 'Undian', tamat: 'Selesai' };
export const LETTERS = 'ABCDEFGHIJKLMNOP'.split('');
export const ROUND_NAME: Record<number, string> = { 4: 'Separuh Akhir', 8: 'Suku Akhir', 16: 'Pusingan 16', 32: 'Pusingan 32', 64: 'Pusingan 64' };

export type Person = { id: string; nama: string; kumpulan: string };
export type Entry = { id: string; p1: Person; p2: Person | null; slot: string | null; drawn_at: string | null };
export type TEvent = { id: string; kind: Kind; gender: Gender; format: Format; groups: number; bracket: number; poolLeft: number; pool: string[]; entries: Entry[] };
export type Tour = { id: string; name: string; status: TStatus; multi: boolean; created_at: string; events: TEvent[] };

/** Jantina daripada nama Melayu: BIN = lelaki, BINTI = perempuan (null jika tidak pasti). */
export function gender(nama: string): 'L' | 'P' | null {
  const n = ` ${nama.toUpperCase()} `;
  if (/\s(BINTI|BT\.?)\s/.test(n)) return 'P';
  if (/\s(BIN|B\.)\s/.test(n)) return 'L';
  return null;
}

/** Semak pasangan Campuran: mesti seorang lelaki dan seorang perempuan (jika jantina dapat dikenal pasti). */
export function mixedOk(a: string, b: string) {
  const x = gender(a), y = gender(b);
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
export function eligible(g: Gender, nama: string) {
  if (g === 'all') return true;
  const x = gender(nama);
  return !x || x === g;
}

export const entryName = (e: Entry) => e.p2 ? `${e.p1.nama} & ${e.p2.nama}` : e.p1.nama;
export const matchOf = (pos: number) => Math.ceil(pos / 2);
