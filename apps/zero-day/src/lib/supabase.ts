import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '');
const supabaseAnonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '');

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/** Lazy client so a missing game-API env does not white-screen the whole app. */
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Game server is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey);
  }
  return client;
}

/** @deprecated Prefer getSupabase() so missing config fails only when used. */
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getSupabase() as object, prop, receiver);
  },
});

export const FUNCTIONS_URL = isSupabaseConfigured
  ? `${supabaseUrl.replace(/\/$/, '')}/functions/v1/game`
  : '';
