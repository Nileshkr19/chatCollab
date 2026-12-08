import { Link, Outlet } from "react-router";
import { MessageSquareCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth.store";

export function PublicLayout() {
  const status = useAuthStore((s) => s.status);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-[var(--text-primary)] hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white">
              <MessageSquareCode className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>ChatCollab</span>
          </Link>

          <nav aria-label="Public navigation" className="flex items-center gap-2">
            {status === "authenticated" ? (
              <Button asChild size="sm">
                <Link to="/app">Open Workspace</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Log in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register">Get started</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] py-6 text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <p>ChatCollab — Team communication and channel productivity.</p>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-[var(--text-secondary)]">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-[var(--text-secondary)]">
              Create account
            </Link>
            <Link to="/forgot-password" className="hover:text-[var(--text-secondary)]">
              Reset password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
