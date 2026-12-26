import { supabase } from '@/lib/supabase';

/**
 * Resolves Authorization + JSON headers for authenticated requests from browser components
 * to Study Flow AI backend routes.
 */
export async function getAuthedJsonHeaders(requestId?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (requestId) {
    headers['X-Request-Id'] = requestId;
  }
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}
