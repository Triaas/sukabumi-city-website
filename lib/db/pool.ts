import { Pool, type PoolConfig, type QueryResultRow } from 'pg';

const LOCAL_DB_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function isLocalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return LOCAL_DB_HOSTS.has(normalized);
}

function shouldUseSslForConnectionString(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    if (sslMode === 'disable') return false;
    if (sslMode && sslMode !== 'prefer' && sslMode !== 'allow') return true;
    return !isLocalHost(parsed.hostname);
  } catch {
    return true;
  }
}

export function getPgPoolConfig(overrides?: Partial<PoolConfig>): PoolConfig {
  const connectionString = process.env.DATABASE_URL?.trim();

  if (connectionString) {
    const useSsl = shouldUseSslForConnectionString(connectionString);
    return {
      connectionString,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      ...overrides,
    };
  }

  const host = process.env.DB_HOST || 'localhost';
  const useSsl = !isLocalHost(host);

  return {
    host,
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_smi_temp',
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    ...overrides,
  };
}

declare global {
  var __sukabumiPgPool: Pool | undefined;
}

function createSharedPool(): Pool {
  const sharedPool = new Pool(getPgPoolConfig({ max: 10 }));
  // Cegah error idle client dari pg menjatuhkan proses Next.js saat DB restart atau koneksi putus sesaat.
  sharedPool.on('error', (err) => {
    console.error('[db/pool] Unexpected error on idle PostgreSQL client:', err);
  });
  return sharedPool;
}

export const pool = globalThis.__sukabumiPgPool ?? createSharedPool();

if (!globalThis.__sukabumiPgPool) {
  globalThis.__sukabumiPgPool = pool;
}

export function isUndefinedTableError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '42P01'
  );
}

/**
 * Menjalankan daftar kueri SQL secara berurutan dan berpindah ke kueri berikutnya
 * apabila tabel belum tersedia (`42P01`), misalnya saat arsip opsional `wp_posts` belum diimpor.
 */
export async function queryWithTableFallback<T extends QueryResultRow = QueryResultRow>(
  queries: string[],
  params: unknown[] = []
): Promise<T[]> {
  for (const sql of queries) {
    try {
      const result = await pool.query<T>(sql, params);
      return result.rows;
    } catch (error) {
      if (!isUndefinedTableError(error)) {
        throw error;
      }
    }
  }
  return [];
}

export default pool;

