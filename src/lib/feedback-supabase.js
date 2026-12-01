import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
// Cliente próprio: não reutiliza nem persiste uma eventual sessão do organizador.
export const feedbackSupabase = url && key && /^https?:\/\//.test(url) && !url.includes('seu-projeto')
  ? createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'beer-run-feedback-auth' },
  })
  : null
