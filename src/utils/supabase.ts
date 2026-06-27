import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Initializes and returns a Supabase client configured for the specific ledger key.
 * The ledger key is passed as a custom 'x-ledger-key' header to satisfy Row Level Security (RLS) policies.
 */
export function getSupabaseClient(ledgerKey: string): SupabaseClient {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false, // We're using custom ledger keys for RLS, no standard supabase auth session needed
    },
    global: {
      headers: {
        'x-ledger-key': ledgerKey,
      },
    },
  });
}
