import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database, Db } from "./types";
import { SUPABASE_URL } from "./env";

let client: Db | null = null;

/**
 * Service-role client. Bypasses RLS — only call it from server code *after* verifying the user,
 * and always scope queries with that verified user id.
 */
export function supabaseAdmin(): Db {
  if (!client) {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
    client = createClient<Database>(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}
