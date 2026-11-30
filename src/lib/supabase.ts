import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Senza URL e chiave l'app resta in "modalità locale": dati sul dispositivo,
// nessun login. Con le due variabili collega il server Supabase.
// La chiave "publishable" è pubblica per progetto: la sicurezza dei dati è
// garantita dalle regole RLS del database, non dal segreto della chiave.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
