import { Navigate, Outlet, useLocation } from "react-router";
import { Loader2 } from "lucide-react";
import { useAuthStore } from "@/stores/auth.store";

function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-label="Checking session"
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
      <p className="text-sm">Restoring your session…</p>
    </div>
  );
}

function getSafeRedirectTarget(state: unknown): string {
  const from = (state as { from?: { pathname?: string; search?: string } } | null)?.from;
  if (!from?.pathname || !from.pathname.startsWith("/") || from.pathname.startsWith("//")) {
    return "/app";
  }
  return `${from.pathname}${from.search ?? ""}`;
}

export function ProtectedRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }

  if (status === "expired") {
    return (
      <Navigate
        to="/login?reason=session-expired"
        replace
        state={{ from: location }}
      />
    );
  }

  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }

  if (status === "authenticated") {
    const target = getSafeRedirectTarget(location.state);
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
