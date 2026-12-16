/** Dikongsi klien & server: label dan logik undian pertandingan. */
export type Kind = 'single' | 'double' | 'mixed';
export type Format = 'liga' | 'kalah';
export type TStatus = 'draf' | 'daftar' | 'undi' | 'tamat';
export const KINDS: Kind[] = ['single', 'double', 'mixed'];
export const KIND_LABEL: Record<Kind, string> = { single: 'Perseorangan', double: 'Beregu', mixed: 'Campuran' };
export const STATUS_LABEL: Record<TStatus, string> = { draf: 'Draf', daftar: 'Pendaftaran dibuka', undi: 'Undian', tamat: 'Selesai' };
export const LETTERS = 'ABCDEFGHIJKLMNOP'.split('');
export const ROUND_NAME: Record<number, string> = { 8: 'Suku Akhir', 16: 'Pusingan 16', 32: 'Pusingan 32', 64: 'Pusingan 64' };

export type Person = { id: string; nama: string; kumpulan: string };
export type Entry = { id: string; p1: Person; p2: Person | null; slot: string | null; drawn_at: string | null };
export type TEvent = { id: string; kind: Kind; format: Format; groups: number; bracket: number; poolLeft: number; pool: string[]; entries: Entry[] };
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

export const entryName = (e: Entry) => e.p2 ? `${e.p1.nama} & ${e.p2.nama}` : e.p1.nama;
export const matchOf = (pos: number) => Math.ceil(pos / 2);
