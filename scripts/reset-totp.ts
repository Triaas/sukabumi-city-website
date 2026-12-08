import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const basePath = path.join(process.cwd(), specifier.slice(2));
      const candidates = [
        basePath,
        `${basePath}.ts`,
        `${basePath}.js`,
        path.join(basePath, 'index.ts'),
        path.join(basePath, 'index.js'),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

function printUsage(): void {
  console.error('Cara penggunaan: pnpm run reset:totp -- <email_super_admin>');
}

async function main(): Promise<void> {
  loadEnvConfig();

  const rawArgs = process.argv.slice(2);
  const args = rawArgs[0] === '--' ? rawArgs.slice(1) : rawArgs;
  const emailArg = (args[0] ?? '').trim();

  const { default: pool } = await import('@/lib/db/pool');

  if (!emailArg) {
    console.error('Gagal: Argumen email Super Admin wajib diisi.');
    printUsage();
    await pool.end();
    process.exit(1);
  }

  try {
    const userRes = await pool.query<{
      id: number;
      name: string;
      email: string;
      role: string;
      totp_enabled: boolean;
    }>(
      `SELECT id, name, email, role, totp_enabled
       FROM public.users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [emailArg]
    );

    const targetUser = userRes.rows[0];
    if (!targetUser) {
      console.error(`Gagal: Akun dengan email "${emailArg}" tidak ditemukan.`);
      process.exitCode = 1;
      return;
    }

    if (targetUser.role !== 'SUPER_ADMIN') {
      console.error(
        `Gagal: Akun "${targetUser.email}" memiliki role "${targetUser.role}". Skrip ini khusus untuk akun SUPER_ADMIN.`
      );
      process.exitCode = 1;
      return;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE public.users
         SET totp_secret_encrypted = NULL,
             totp_enabled = FALSE,
             totp_verified_at = NULL,
             totp_last_step = NULL,
             totp_failed_attempts = 0,
             totp_locked_until = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [targetUser.id]
      );

      await client.query(
        `DELETE FROM public.sessions
         WHERE user_id = $1`,
        [targetUser.id]
      );

      await client.query('COMMIT');
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }

    console.log('Google Authenticator berhasil direset.');
    console.log(`- Nama  : ${targetUser.name}`);
    console.log(`- Email : ${targetUser.email}`);
    console.log('- Status: Nonaktif (semua sesi aktif telah dicabut)');
  } catch (error) {
    console.error('Gagal mereset Google Authenticator:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

void main();
