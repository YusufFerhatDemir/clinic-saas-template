import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/api-base";

/**
 * DB-backed feature flag hook reading from system_settings table.
 *
 * @example
 * const isEnabled = useFeatureFlag("stripe_payments", true);
 * if (isEnabled) { ... }
 */
export function useFeatureFlag(
  key: string,
  defaultValue: boolean = false
): boolean {
  const { data } = useQuery({
    queryKey: ["feature-flag", key],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", key)
        .single();

      if (error || !data) return defaultValue;

      // Parse boolean value
      const val = data.value;
      if (typeof val === "boolean") return val;
      if (typeof val === "string") return val === "true" || val === "1";
      return defaultValue;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000,
  });

  return data ?? defaultValue;
}
