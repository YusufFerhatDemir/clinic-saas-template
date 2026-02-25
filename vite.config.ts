import { defineConfig, type PluginOption } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(async () => {
  const analyzePlugins: PluginOption[] = [];
  if (process.env.ANALYZE === "true") {
    const { visualizer } = await import("rollup-plugin-visualizer");
    analyzePlugins.push(
      visualizer({
        open: true,
        filename: "stats.html",
        gzipSize: true,
        brotliSize: true,
      }),
    );
  }

  return {
    plugins: [
      tailwindcss(),
      react(),
      ...analyzePlugins,
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.ico", "apple-touch-icon.png", "mask-icon.svg"],
        manifest: {
          name: "{{CLINIC_NAME}} Patient Portal",
          short_name: "{{APP_SLUG}}",
          description: "Your personal health management portal",
          theme_color: "{{BRAND_PRIMARY_COLOR}}",
          background_color: "#ffffff",
          display: "standalone",
          orientation: "portrait",
          scope: "/",
          start_url: "/",
          icons: [
            { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
            { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
            { src: "pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff2}"],
          navigateFallback: "index.html",
          navigateFallbackDenylist: [/^\/api/, /^\/supabase/],
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "gstatic-fonts-cache",
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],

    resolve: {
      extensions: [".js", ".jsx", ".ts", ".tsx", ".json"],
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },

    build: {
      target: "esnext",
      outDir: "build",
      rollupOptions: {
        output: {
          manualChunks(id) {
            // Small shared utilities -- isolate to prevent them from being
            // pulled into larger vendor chunks (e.g., clsx into recharts)
            if (
              id.includes("node_modules/clsx/") ||
              id.includes("node_modules/tailwind-merge/")
            ) {
              return "vendor-utils";
            }

            // Core React runtime
            if (
              id.includes("node_modules/react/") ||
              id.includes("node_modules/react-dom/") ||
              id.includes("node_modules/react-router/")
            ) {
              return "vendor-react";
            }

            // Radix UI primitives
            if (id.includes("node_modules/@radix-ui/")) {
              return "vendor-radix";
            }

            // Charts (lazy-loaded -- separate chunk to avoid 395KB on every page)
            if (id.includes("node_modules/recharts/")) {
              return "vendor-charts";
            }

            // Error monitoring
            if (id.includes("node_modules/@sentry/")) {
              return "vendor-sentry";
            }

            // Supabase client
            if (id.includes("node_modules/@supabase/")) {
              return "vendor-supabase";
            }

            // Icons
            if (id.includes("node_modules/lucide-react/")) {
              return "vendor-icons";
            }

            // NOTE: Portal/page chunks are NOT manually defined here.
            // All pages are lazy-loaded via lazyWithRetry() in AppRouter,
            // so Rollup naturally splits at dynamic import() boundaries.
          },
        },
      },
      chunkSizeWarningLimit: 600,
    },

    server: {
      port: 5173,
      host: true,
      open: true,
    },
  };
});
