import { createClient } from '@supabase/supabase-js'
import { assertSupabaseEnv, env } from './env.js'

let adminClient = null
let anonClient = null

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
}

export function getSupabaseAdmin() {
  if (!adminClient) {
    assertSupabaseEnv()
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, clientOptions)
  }
  return adminClient
}

export function getSupabaseAuth() {
  if (!anonClient) {
    assertSupabaseEnv()
    anonClient = createClient(env.supabaseUrl, env.supabaseAnonKey, clientOptions)
  }
  return anonClient
}
