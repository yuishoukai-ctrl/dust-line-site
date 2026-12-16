import { createClient } from '@supabase/supabase-js'
import { isRecoveryPage, observeRecovery } from './passwordRecovery'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
const recovering = isRecoveryPage(globalThis.window?.location)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: !recovering,
      autoRefreshToken: !recovering,
      detectSessionInUrl: true,
    },
  })
  : null

if (supabase && recovering) observeRecovery(supabase)
