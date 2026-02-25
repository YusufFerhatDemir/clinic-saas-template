/**
 * Fetch wrapper with configurable retry logic and exponential backoff.
 */

export interface RetryConfig {
  maxRetries?: number;
  baseDelay?: number;    // ms
  maxDelay?: number;     // ms
  retryOnStatus?: number[];
  onRetry?: (attempt: number, error: Error) => void;
}

const DEFAULT_CONFIG: Required<RetryConfig> = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  retryOnStatus: [429, 500, 502, 503, 504],
  onRetry: () => {},
};

/**
 * Calculate delay with exponential backoff + jitter.
 */
function getDelay(attempt: number, baseDelay: number, maxDelay: number): number {
  const exponential = baseDelay * Math.pow(2, attempt);
  const jitter = Math.random() * baseDelay;
  return Math.min(exponential + jitter, maxDelay);
}

/**
 * Fetch with automatic retry on transient failures.
 *
 * @example
 * const data = await fetchWithRetry('/api/data', {
 *   method: 'GET',
 * }, {
 *   maxRetries: 3,
 *   retryOnStatus: [429, 503],
 * });
 */
export async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  retryConfig?: RetryConfig
): Promise<Response> {
  const config = { ...DEFAULT_CONFIG, ...retryConfig };
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);

      // Don't retry on success or client errors (except retryable ones)
      if (
        response.ok ||
        !config.retryOnStatus.includes(response.status)
      ) {
        return response;
      }

      // Retryable status code
      lastError = new Error(
        `HTTP ${response.status}: ${response.statusText}`
      );
    } catch (error) {
      // Network error
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry aborted requests
      if (lastError.name === "AbortError") {
        throw lastError;
      }
    }

    // Don't wait after last attempt
    if (attempt < config.maxRetries) {
      config.onRetry(attempt + 1, lastError!);
      const delay = getDelay(attempt, config.baseDelay, config.maxDelay);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError ?? new Error("All retry attempts failed");
}
