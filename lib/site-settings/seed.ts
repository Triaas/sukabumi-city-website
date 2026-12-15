import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Pool } from 'pg';
import type { SiteSectionKey } from './types';

function resolveTsCandidate(basePath: string): string | null {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.js`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

// Node --experimental-strip-types membutuhkan resolver eksplisit untuk import tanpa ekstensi .ts.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const resolved = resolveTsCandidate(
        path.join(process.cwd(), specifier.slice(2))
      );
      if (resolved) return nextResolve(resolved, context);
    }

    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file:')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const resolved = resolveTsCandidate(path.resolve(parentDir, specifier));
      if (resolved) return nextResolve(resolved, context);
    }

    return nextResolve(specifier, context);
  },
});

function loadEnvFile(filename: string): void {
  const envPath = path.join(process.cwd(), filename);
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function loadEnvConfig(): void {
  loadEnvFile('.env.local');
  loadEnvFile('.env');
}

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

function createPgPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (connectionString) {
    const useSsl = shouldUseSslForConnectionString(connectionString);
    return new Pool({
      connectionString,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }

  const host = process.env.DB_HOST || 'localhost';
  const useSsl = !isLocalHost(host);
  return new Pool({
    host,
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_smi_temp',
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
}

async function runMigrationAndSeed(): Promise<void> {
  loadEnvConfig();

  const { DEFAULT_SITE_SETTINGS } = await import('./defaults');

  if (process.argv.includes('--check')) {
    const keys = Object.keys(DEFAULT_SITE_SETTINGS);
    console.log(
      `[CHECK OK] Konfigurasi default site_settings siap (${keys.join(', ')}).`
    );
    return;
  }

  const pool = createPgPool();

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.site_settings (
        section_key VARCHAR(64) PRIMARY KEY,
        data JSONB NOT NULL,
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(
      `DELETE FROM public.site_settings WHERE section_key = 'welcome'`
    );

    const keys = Object.keys(DEFAULT_SITE_SETTINGS) as SiteSectionKey[];
    for (const key of keys) {
      await pool.query(
        `INSERT INTO public.site_settings (section_key, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (section_key) DO NOTHING`,
        [key, JSON.stringify(DEFAULT_SITE_SETTINGS[key])]
      );
    }

    const { rows } = await pool.query<{ section_key: string }>(
      `SELECT section_key FROM public.site_settings ORDER BY section_key ASC`
    );
    console.log(
      'Migrasi & seed public.site_settings berhasil. Section terdaftar:',
      rows.map((r) => r.section_key).join(', ')
    );
  } finally {
    await pool.end();
  }
}

runMigrationAndSeed().catch((err) => {
  console.error('Gagal menjalankan migrasi site_settings:', err);
  process.exit(1);
});
