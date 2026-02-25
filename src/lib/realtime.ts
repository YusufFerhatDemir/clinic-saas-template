/**
 * Realtime subscription utilities
 *
 * Pattern: Supabase Realtime channels + TanStack Query cache invalidation.
 * When a row changes in the database, the subscription triggers a cache
 * invalidation which causes affected queries to refetch.
 *
 * @example
 * // In a component or hook:
 * useEffect(() => {
 *   const channel = subscribeToTable("messages", "INSERT", () => {
 *     queryClient.invalidateQueries({ queryKey: queryKeys.messages.all });
 *   });
 *   return () => { channel.unsubscribe(); };
 * }, [queryClient]);
 */

import { supabase } from "@/lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";

type PostgresEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

/**
 * Subscribe to changes on a Supabase table
 *
 * @param table - The table name to listen to
 * @param event - The event type: INSERT, UPDATE, DELETE, or * for all
 * @param callback - Called when the event fires, with the payload
 * @param filter - Optional filter string (e.g., "user_id=eq.abc123")
 * @returns RealtimeChannel (call .unsubscribe() in cleanup)
 */
export function subscribeToTable(
  table: string,
  event: PostgresEvent,
  callback: (payload: { new: Record<string, unknown>; old: Record<string, unknown> }) => void,
  filter?: string,
): RealtimeChannel {
  const channelName = `${table}-${event}-${filter || "all"}-${Date.now()}`;

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes" as any,
      {
        event,
        schema: "public",
        table,
        ...(filter ? { filter } : {}),
      },
      (payload: any) => {
        callback({
          new: payload.new || {},
          old: payload.old || {},
        });
      },
    )
    .subscribe();

  return channel;
}

/**
 * Subscribe to presence changes (e.g., online users)
 *
 * @param channelName - A unique channel name
 * @param onSync - Called when presence state updates
 * @returns RealtimeChannel
 */
export function subscribeToPresence(
  channelName: string,
  onSync: (state: Record<string, unknown[]>) => void,
): RealtimeChannel {
  const channel = supabase
    .channel(channelName)
    .on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      onSync(state as Record<string, unknown[]>);
    })
    .subscribe();

  return channel;
}

/**
 * Helper to create a realtime hook pattern for TanStack Query
 *
 * @example
 * const channel = createQueryInvalidationSubscription(
 *   queryClient,
 *   "appointments",
 *   "*",
 *   queryKeys.appointments.all,
 * );
 */
export function createQueryInvalidationSubscription(
  queryClient: { invalidateQueries: (opts: { queryKey: readonly unknown[] }) => void },
  table: string,
  event: PostgresEvent,
  queryKey: readonly unknown[],
  filter?: string,
): RealtimeChannel {
  return subscribeToTable(
    table,
    event,
    () => {
      queryClient.invalidateQueries({ queryKey });
    },
    filter,
  );
}
