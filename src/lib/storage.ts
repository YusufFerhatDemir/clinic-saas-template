/**
 * Type-safe localStorage wrapper with TTL, namespace prefix, and error handling.
 * Handles Safari private mode, SSR, and JSON serialization safely.
 */

const PREFIX = "{{APP_SLUG}}-";

function isAvailable(): boolean {
  try {
    const key = "__storage_test__";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

interface StoredItem<T> {
  value: T;
  expiry?: number; // Unix timestamp
}

export const storage = {
  /**
   * Get a value from localStorage with type safety.
   * Returns defaultValue if key doesn't exist or is expired.
   */
  get<T>(key: string, defaultValue: T | null = null): T | null {
    if (!isAvailable()) return defaultValue;

    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw === null) return defaultValue;

      const item: StoredItem<T> = JSON.parse(raw);

      // Check TTL expiry
      if (item.expiry && Date.now() > item.expiry) {
        localStorage.removeItem(PREFIX + key);
        return defaultValue;
      }

      return item.value;
    } catch {
      // If JSON parse fails, try returning raw string
      try {
        return localStorage.getItem(PREFIX + key) as unknown as T;
      } catch {
        return defaultValue;
      }
    }
  },

  /**
   * Set a value in localStorage with optional TTL (in seconds).
   */
  set<T>(key: string, value: T, ttlSeconds?: number): void {
    if (!isAvailable()) return;

    try {
      const item: StoredItem<T> = {
        value,
        ...(ttlSeconds && { expiry: Date.now() + ttlSeconds * 1000 }),
      };
      localStorage.setItem(PREFIX + key, JSON.stringify(item));
    } catch {
      // localStorage full or other error — silently fail
    }
  },

  /**
   * Remove a key from localStorage.
   */
  remove(key: string): void {
    if (!isAvailable()) return;
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      // Silently fail
    }
  },

  /**
   * Clear all keys with the app prefix.
   */
  clearAll(): void {
    if (!isAvailable()) return;
    try {
      const keys = Object.keys(localStorage).filter((k) =>
        k.startsWith(PREFIX)
      );
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {
      // Silently fail
    }
  },
};
