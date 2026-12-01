"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { createClient } from "@/lib/supabase/client";

/**
 * Keeps server-rendered data fresh.
 * Uses Supabase Realtime when available and falls back to a periodic refresh.
 * RLS is still applied by Realtime, so only rows the user may read are delivered.
 */
export function RealtimeRefresher({
  tables,
  intervalMs = 60_000,
  enabled = true,
}: {
  tables: string[];
  intervalMs?: number;
  enabled?: boolean;
}) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tablesKey = tables.join(",");

  useEffect(() => {
    if (!enabled) return;

    function scheduleRefresh() {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        router.refresh();
      }, 350);
    }

    let unsubscribe: (() => void) | null = null;

    try {
      const supabase = createClient();
      const channel = supabase.channel(
        `reachly-refresh-${tablesKey.replace(/[^a-z0-9-]/gi, "")}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
      );

      for (const table of tables) {
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          scheduleRefresh,
        );
      }

      channel.subscribe();
      unsubscribe = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      // Realtime is optional; the interval below keeps data reasonably fresh.
    }

    const interval = window.setInterval(scheduleRefresh, intervalMs);

    function onVisible() {
      if (document.visibilityState === "visible") scheduleRefresh();
    }
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (timer.current) clearTimeout(timer.current);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      unsubscribe?.();
    };
  }, [enabled, intervalMs, router, tablesKey]);

  return null;
}
