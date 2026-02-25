/**
 * Centralized API service base with Supabase auth header injection,
 * typed responses, and error handling.
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Call a Supabase Edge Function with auth headers.
 */
export async function callEdgeFunction<T = unknown>(
  functionName: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  }
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/${functionName}`,
    {
      method: options?.method ?? "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token ?? SUPABASE_ANON_KEY}`,
        ...options?.headers,
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Edge function "${functionName}" failed (${response.status}): ${errorBody}`
    );
  }

  return response.json() as Promise<T>;
}

/**
 * Call a Supabase Edge Function with service role (admin-only operations).
 * WARNING: Only use this for admin operations — never expose service role key to client.
 */
export async function callEdgeFunctionAsServiceRole<T = unknown>(
  functionName: string,
  body?: unknown
): Promise<T> {
  // Service role calls should go through a proxy or use supabase client
  // This is a placeholder — in production, admin operations go through
  // Supabase RPC or Edge Functions with proper role checks
  return callEdgeFunction<T>(functionName, { body });
}
