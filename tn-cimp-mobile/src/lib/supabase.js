import { createClient } from '@supabase/supabase-js';

// Vite uses VITE_ prefix (not NEXT_PUBLIC_) and import.meta.env (not process.env)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);