import fs from 'fs';
import path from 'path';
import {
  getForgotPasswordGatewayPath,
  getLoginGatewayPath,
} from '../../lib/auth/gateways';
import type { UserRole } from '../../lib/auth/types';

let envLoaded = false;

export function ensureEnvLocalLoaded(): void {
  if (envLoaded) return;
  envLoaded = true;

  const envPath = path.join(process.cwd(), '.env.local');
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

export function getRoleLoginPath(role: UserRole): string {
  ensureEnvLocalLoaded();
  return getLoginGatewayPath(role);
}

export function getRoleForgotPasswordPath(role: UserRole): string {
  ensureEnvLocalLoaded();
  return getForgotPasswordGatewayPath(role);
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
