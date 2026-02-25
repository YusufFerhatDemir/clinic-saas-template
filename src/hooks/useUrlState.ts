import { useState, useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Sync state with URL query params. Supports browser back/forward.
 *
 * @example
 * const [search, setSearch] = useUrlState("q", "");
 * const [page, setPage] = useUrlState("page", "1");
 */
export function useUrlState<T extends string>(
  key: string,
  defaultValue: T
): [T, (value: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const [value, setValue] = useState<T>(
    () => (searchParams.get(key) as T) ?? defaultValue
  );

  // Sync from URL on back/forward navigation
  useEffect(() => {
    const urlValue = searchParams.get(key) as T;
    if (urlValue !== null && urlValue !== value) {
      setValue(urlValue);
    }
  }, [searchParams, key, value]);

  const updateValue = useCallback(
    (newValue: T) => {
      setValue(newValue);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (newValue === defaultValue || newValue === "") {
            next.delete(key);
          } else {
            next.set(key, newValue);
          }
          return next;
        },
        { replace: true }
      );
    },
    [key, defaultValue, setSearchParams]
  );

  return [value, updateValue];
}
