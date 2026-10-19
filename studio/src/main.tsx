import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/bricolage-grotesque/400.css";
import "@fontsource/bricolage-grotesque/500.css";
import "@fontsource/bricolage-grotesque/600.css";
import "@fontsource/bricolage-grotesque/700.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/newsreader/500-italic.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./styles.css";
import "./theme/01-tokens.css";
import "./theme/02-home.css";
import "./theme/03-editor.css";
import "./theme/04-timeline.css";
import "./theme/05-inspector.css";
import "./theme/06-pickers.css";
import "./theme/07-modals-motion.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element bulunamadı.");
}

/**
 * Tarayıcı önizlemesi yalnızca geliştirmede gerekir; ayrı pakete alınır.
 * Üretim derlemesinde bu dal tamamen düşer, böylece Remotion sahne sistemi
 * ana pakete girmez.
 */
const boot = async (): Promise<void> => {
  if (import.meta.env.DEV) {
    const { installPreview } = await import("./lib/preview");
    installPreview();
  }

  createRoot(container).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
};

void boot();
