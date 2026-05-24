// Browser client — use in Client Components and services
export { createClient } from '@/utils/supabase/client'

import { createBrowserClient } from '@supabase/ssr'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
export const supabase = createBrowserClient(url, key)
