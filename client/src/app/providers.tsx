import { type ReactNode, useEffect, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import {
  bootstrapAuthSession,
  initAuthApiBridge,
} from "@/features/auth/hooks/useAuth";
import { createAppQueryClient } from "./query-client";

interface AppProvidersProps {
  children: ReactNode;
  skipAuthBootstrap?: boolean;
}

export function AppProviders({
  children,
  skipAuthBootstrap = false,
}: AppProvidersProps) {
  const [queryClient] = useState(() => {
    initAuthApiBridge();
    return createAppQueryClient();
  });

  useEffect(() => {
    if (!skipAuthBootstrap) {
      void bootstrapAuthSession();
    }
  }, [skipAuthBootstrap]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            classNames: {
              toast:
                "bg-[var(--bg-surface-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)]",
            },
          }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
