import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { RuntimeConfigError, getRuntimeConfig } from "@/lib/env";
import "./index.css";

function renderFatalConfigError(message: string): void {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  rootEl.innerHTML = `
    <main style="min-height:100vh;display:grid;place-items:center;background:#0b0d12;color:#f1f5f9;font-family:Inter,system-ui,sans-serif;padding:24px;">
      <section style="max-width:480px;border:1px solid rgba(239,68,68,0.35);background:#12161f;border-radius:12px;padding:24px;">
        <h1 style="margin:0 0 8px;font-size:18px;color:#fca5a5;">Application Configuration Error</h1>
        <p style="margin:0;font-size:14px;color:#94a3b8;line-height:1.5;">${message}</p>
      </section>
    </main>
  `;
}

async function bootstrap(): Promise<void> {
  try {
    getRuntimeConfig();
  } catch (error) {
    const message =
      error instanceof RuntimeConfigError
        ? error.message
        : "Invalid frontend runtime configuration.";
    renderFatalConfigError(message);
    return;
  }

  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("Root container #root not found.");
  }

  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
