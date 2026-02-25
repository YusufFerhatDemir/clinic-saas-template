import React from "react";

/**
 * React.lazy wrapper with two-stage chunk load recovery.
 *
 * Recovery strategy:
 * 1. Retry the dynamic import after a 1-second delay
 * 2. If retry also fails, reload the page to fetch fresh chunks
 *    (with a sessionStorage guard to prevent infinite reload loops)
 *
 * This handles the common "ChunkLoadError" that occurs after deployments
 * when users have stale HTML referencing old chunk filenames.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry(
  importFn: () => Promise<{ default: React.ComponentType<any> }>,
): ReturnType<typeof React.lazy> {
  return React.lazy(() =>
    importFn().catch((error: Error) => {
      const lowerMsg = (error.message || "").toLowerCase();
      const isChunkError =
        lowerMsg.includes("failed to fetch") ||
        lowerMsg.includes("importing a module script failed") ||
        lowerMsg.includes("loading chunk") ||
        lowerMsg.includes("loading css chunk") ||
        lowerMsg.includes("dynamically imported module") ||
        lowerMsg.includes("failed to fetch dynamically imported module") ||
        lowerMsg.includes("error resolving module specifier");

      if (!isChunkError) throw error;

      // Stage 1: Retry after 1s delay
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return new Promise<{ default: React.ComponentType<any> }>((resolve) =>
        setTimeout(resolve, 1000),
      )
        .then(() => importFn())
        .catch(() => {
          // Stage 2: Reload page with sessionStorage loop guard
          const reloadKey = "chunk-reload-" + window.location.pathname;
          if (!sessionStorage.getItem(reloadKey)) {
            sessionStorage.setItem(reloadKey, "1");
            window.location.reload();
          }
          throw error;
        });
    }),
  );
}
