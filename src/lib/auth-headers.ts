import { supabase } from '@/lib/supabase';

/**
 * Resolves Authorization + JSON headers for authenticated requests from browser components
 * to Study Flow AI backend routes.
 */
export async function getAuthedJsonHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}
