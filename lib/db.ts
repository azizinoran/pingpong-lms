import 'server-only';
import postgres from 'postgres';

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __ppSql?: Sql };

const isoTs = { to: 1184, from: [1114, 1184], serialize: (x: unknown) => x, parse: (x: string) => new Date(x).toISOString() };
const rawDate = { to: 1082, from: [1082], serialize: (x: unknown) => x, parse: (x: string) => x };

/** Sambungan PostgreSQL (Neon). Hanya untuk kod server. */
export function db(): Sql {
  if (!g.__ppSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL belum ditetapkan.');
    const local = /@(localhost|127\.0\.0\.1)|host=\//.test(url);
    g.__ppSql = postgres(url, {
      max: 1,                 // sesuai untuk fungsi serverless Vercel
      prepare: false,         // serasi dengan pooler Neon (PgBouncer)
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: local ? false : 'require',
      types: { isoTs, rawDate } as never
    });
  }
  return g.__ppSql;
}

/** Kod ralat unik PostgreSQL. */
export const isUnique = (e: unknown) => (e as { code?: string })?.code === '23505';
