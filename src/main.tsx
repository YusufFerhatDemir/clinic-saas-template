import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppRouter } from "./router/AppRouter";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import "./styles/globals.css";

// Initialize Sentry error tracking + Core Web Vitals (deferred)
import("@/lib/sentry").then(({ initSentry, initWebVitals }) => {
  initSentry();
  initWebVitals();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <AppRouter />
    </ErrorBoundary>
  </StrictMode>,
);
