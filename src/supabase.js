import { createClient } from '@supabase/supabase-js'

// Only public values: the project URL and the publishable key.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
