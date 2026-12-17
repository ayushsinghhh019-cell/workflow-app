import { createClient, type User, type SupabaseClient } from '@supabase/supabase-js';

interface RateBucket {
  count: number;
  resetAtMs: number;
}

const rateBuckets = new Map<string, RateBucket>();

/**
 * Validates the caller's Supabase Bearer JWT before allowing access to billed AI
 * or user-mutating server endpoints.
 */
export async function requireSupabaseUser(req: Request): Promise<
  | { user: User; client: SupabaseClient }
  | { error: string; status: 401 | 500 }
> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    return { error: 'Supabase environment variables are not configured.', status: 500 };
  }

  const authHeader = req.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return { error: 'Authentication required. Please sign in and retry.', status: 401 };
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) {
    return { error: 'Session invalid or expired. Please sign in again.', status: 401 };
  }

  return { user: data.user, client };
}

/**
 * Lightweight per-instance sliding window rate limiter keyed by user ID and route.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    rateBuckets.forEach((bucket, bucketKey) => {
      if (bucket.resetAtMs <= now) rateBuckets.delete(bucketKey);
    });
  }

  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAtMs <= now) {
    rateBuckets.set(key, { count: 1, resetAtMs: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function isRetryableGeminiError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null
      ? JSON.stringify(error)
      : String(error ?? '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('rate limit')
  );
}

/**
 * Restricts test Web Push relays strictly to HTTPS browser push endpoints to prevent SSRF.
 */
export function isAllowedPushEndpoint(rawEndpoint: string): boolean {
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'fcm.googleapis.com' ||
      host === 'android.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' ||
      host === 'push.services.mozilla.com' ||
      host.endsWith('.push.apple.com') ||
      host.endsWith('.notify.windows.com') ||
      host.endsWith('.push.services.mozilla.com')
    );
  } catch {
    return false;
  }
}
