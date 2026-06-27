import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Cache of Supabase clients keyed by ledger key.
 * Each ledger gets exactly one client so that `subscribe` and `syncAll`
 * share the same realtime connection and RLS context.
 */
const supabaseClientCache = new Map<string, SupabaseClient>();

/**
 * Initializes and returns a Supabase client configured for the specific ledger key.
 * The ledger key is passed as a custom 'x-ledger-key' header to satisfy Row Level Security (RLS) policies.
 *
 * Clients are memoized per ledger key so the sync service and realtime
 * subscription reuse the same underlying connection.
 */
export function getSupabaseClient(ledgerKey: string): SupabaseClient {
  const cached = supabaseClientCache.get(ledgerKey);
  if (cached) {
    return cached;
  }

  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false, // We're using custom ledger keys for RLS, no standard supabase auth session needed
    },
    global: {
      headers: {
        'x-ledger-key': ledgerKey,
      },
    },
  });

  supabaseClientCache.set(ledgerKey, client);
  return client;
}
