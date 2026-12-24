/**
 * Supabase client configuration.
 * 
 * NOTE: Real integration (createClient, RLS, migrations) will be added in Tahap 2 & 3.
 * This file only exports the URL/Key placeholders so the app can compile.
 */

// Environment variables are injected via Vite: import { supabaseUrl, supabaseAnonKey } from '$env/private'
// For now, expose typed helpers that read from process env or fall back to placeholders.

export const supabaseConfig = {
  url: import.meta.env.VITE_SUPABASE_URL || 'https://your-project.supabase.co',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key',
}

export type { SupabaseClient } from '@supabase/supabase-js'
// export type Database ditambahkan di Tahap 2