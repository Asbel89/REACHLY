"use client";

import { createBrowserClient } from "@supabase/ssr";

import { requireSupabaseConfig } from "./config";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Browser client used only for Realtime subscriptions.
 * All data mutations happen in server actions.
 */
export function createClient() {
  if (!browserClient) {
    const { url, anonKey } = requireSupabaseConfig();
    browserClient = createBrowserClient(url, anonKey);
  }
  return browserClient;
}
