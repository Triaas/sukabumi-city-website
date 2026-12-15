import { headers } from 'next/headers';

export const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 5;
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_ERROR_MESSAGE =
  'Terlalu banyak percobaan gagal. Silakan coba lagi dalam beberapa menit.';

const MAX_TRACKED_KEYS = 5000;

type RateLimitStore = Map<string, number[]>;

declare global {
  var __sukabumiAuthRateLimitStore: RateLimitStore | undefined;
}

// Simpan di globalThis agar state tetap konsisten saat modul dimuat ulang di mode dev.
function getStore(): RateLimitStore {
  if (!globalThis.__sukabumiAuthRateLimitStore) {
    globalThis.__sukabumiAuthRateLimitStore = new Map<string, number[]>();
  }
  return globalThis.__sukabumiAuthRateLimitStore;
}

function normalizeClientIp(rawIp: string): string {
  const trimmed = rawIp.trim();
  if (!trimmed) return '127.0.0.1';
  if (trimmed === '::1' || trimmed === '::ffff:127.0.0.1') {
    return '127.0.0.1';
  }
  return trimmed;
}

export async function getClientIpFromHeaders(): Promise<string> {
  try {
    const reqHeaders = await headers();
    // Prioritaskan X-Real-IP yang ditimpa langsung oleh Nginx ($remote_addr) agar klien tidak dapat memalsukan IP.
    const realIp = reqHeaders.get('x-real-ip')?.trim();
    if (realIp) {
      return normalizeClientIp(realIp);
    }

    // Jika memakai X-Forwarded-For, ambil hop paling kanan yang ditambahkan reverse proxy tepercaya.
    const forwardedFor = reqHeaders.get('x-forwarded-for');
    if (forwardedFor) {
      const hops = forwardedFor
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      const trustedHop = hops[hops.length - 1];
      if (trustedHop) {
        return normalizeClientIp(trustedHop);
      }
    }
  } catch {
    // Fallback aman apabila konteks header request tidak tersedia.
  }

  return '127.0.0.1';
}

export function buildAuthRateLimitKey(
  scope:
    | 'login'
    | 'password-change'
    | 'totp-setup'
    | 'password-reset'
    | 'password-reset-confirm',
  ip: string,
  identifier: string | number
): string {
  const normalizedIp = normalizeClientIp(ip);
  const normalizedId = String(identifier).trim().toLowerCase();
  return `${scope}:${normalizedIp}:${normalizedId}`;
}

function pruneExpiredTimestamps(
  store: RateLimitStore,
  key: string,
  now: number,
  windowMs: number
): number[] {
  const existing = store.get(key);
  if (!existing || existing.length === 0) {
    return [];
  }

  const cutoff = now - windowMs;
  const active = existing.filter((ts) => ts > cutoff);
  if (active.length === 0) {
    store.delete(key);
    return [];
  }

  if (active.length !== existing.length) {
    store.set(key, active);
  }
  return active;
}

function sweepStaleEntries(
  store: RateLimitStore,
  now: number,
  windowMs: number
): void {
  if (store.size < MAX_TRACKED_KEYS) {
    return;
  }

  const cutoff = now - windowMs;
  for (const [entryKey, timestamps] of store.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      store.delete(entryKey);
    } else if (active.length !== timestamps.length) {
      store.set(entryKey, active);
    }
  }
}

export interface RateLimitStatus {
  limited: boolean;
  retryAfterSeconds: number;
}

export function getRateLimitStatus(
  key: string,
  maxAttempts: number = AUTH_RATE_LIMIT_MAX_ATTEMPTS,
  windowMs: number = AUTH_RATE_LIMIT_WINDOW_MS
): RateLimitStatus {
  const now = Date.now();
  const store = getStore();
  const active = pruneExpiredTimestamps(store, key, now, windowMs);
  if (active.length < maxAttempts) {
    return { limited: false, retryAfterSeconds: 0 };
  }

  const blockingTimestamp = active[active.length - maxAttempts];
  const remainingMs = blockingTimestamp + windowMs - now;
  const retryAfterSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
  return { limited: true, retryAfterSeconds };
}

export function isRateLimited(
  key: string,
  maxAttempts: number = AUTH_RATE_LIMIT_MAX_ATTEMPTS,
  windowMs: number = AUTH_RATE_LIMIT_WINDOW_MS
): boolean {
  return getRateLimitStatus(key, maxAttempts, windowMs).limited;
}

export function recordFailedAttempt(
  key: string,
  windowMs: number = AUTH_RATE_LIMIT_WINDOW_MS
): number {
  const now = Date.now();
  const store = getStore();
  sweepStaleEntries(store, now, windowMs);

  const active = pruneExpiredTimestamps(store, key, now, windowMs);
  active.push(now);
  store.set(key, active);
  return active.length;
}

export function resetRateLimit(key: string): void {
  getStore().delete(key);
}
