import { useState, useEffect, useMemo } from "react";

/**
 * Debounced search input hook.
 *
 * @example
 * const { query, debouncedQuery, setQuery, isDebouncing } = useDebouncedSearch(300);
 * // query: immediate value (for input display)
 * // debouncedQuery: debounced value (for API calls)
 */
export function useDebouncedSearch(delayMs: number = 300) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isDebouncing, setIsDebouncing] = useState(false);

  useEffect(() => {
    if (query === debouncedQuery) {
      setIsDebouncing(false);
      return;
    }

    setIsDebouncing(true);
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      setIsDebouncing(false);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [query, delayMs, debouncedQuery]);

  return useMemo(
    () => ({
      query,
      debouncedQuery,
      setQuery,
      isDebouncing,
      clear: () => {
        setQuery("");
        setDebouncedQuery("");
      },
    }),
    [query, debouncedQuery, isDebouncing]
  );
}
