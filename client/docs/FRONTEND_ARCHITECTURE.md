# ChatCollab Frontend Architecture

## Overview

`client/` is a React 19 + strict TypeScript + Vite 8 application designed with a dark-first SaaS visual system (with optional light/system theme tokens) and clean service boundaries so development begins with MSW + `MockRealtimeAdapter` and transitions incrementally to the verified Express + Socket.IO backend in `server/`.

## Layering & Boundaries

1. **UI Components (`src/components/`, `src/features/*/components/`, `src/features/*/pages/`)**
   - Render accessible Radix/Tailwind primitives and feature UI.
   - Never import static mock fixtures directly and never inspect whether data comes from MSW or the Express server.
2. **Feature Hooks (`src/features/*/hooks/`)**
   - Encapsulate TanStack Query (`useQuery`, `useInfiniteQuery`, `useMutation`) and optimistic cache reconciliation.
3. **Service Contracts (`src/services/contracts/`)**
   - Typed interfaces for `AuthService`, `WorkspaceService`, `MemberService`, `ChannelService`, `MessageService`, `AttachmentService`, `DirectMessageService`, `NotificationService`, `TaskService`, `SearchService`, `ProfileService`.
4. **Transport & Mocks (`src/services/api/`, `src/services/socket/`, `src/mocks/`)**
   - `apiClient` (Axios) configured with `withCredentials: true`, single-flight `401` refresh interceptor, and normalized `AppApiError`.
   - `RealtimeAdapter` interface implemented initially by `MockRealtimeAdapter` and later by `SocketIORealtimeAdapter`.
   - MSW browser worker (`public/mockServiceWorker.js`) + Vitest Node server (`src/mocks/server.ts`).
5. **Client State (`src/stores/`)**
   - Zustand owns only shared client/session UI state (`useAuthStore`, `useWorkspaceStore`, `useUiStore`, `useRealtimeStore`). Server entities stay in TanStack Query.

## Bundle Splitting, Accessibility & Theming

- **Bundle Splitting**: `vite.config.ts` configures Rolldown vendor chunk groups (`react-vendor`, `ui-vendor`, `data-vendor`, `mocks-vendor`) and `AppLayout`/`PublicLayout` dynamically import mock reset utilities only on mock reset actions.
- **Accessibility & Responsive Shell**: Both `AppLayout` and `PublicLayout` expose skip-to-content links targeting `#main-content`, semantic `<main>` landmarks, keyboard shortcuts (`Ctrl/Cmd+K` quick search, `Enter`/`Shift+Enter` composer), Radix modal/dialog focus trapping, and mobile slide-over navigation/details drawers.
- **Preferences & Tokens**: `src/styles/tokens.css` defines dark-first CSS custom properties plus `:root[data-theme="light"]`, toggled at runtime via `applyThemePreference()` (`src/lib/theme.ts`), while `useUiStore.messageDensity` adjusts timeline density (`COMFORTABLE` / `COMPACT`).

## Security & Production Guardrails

- `resolveRuntimeConfig()` (`src/lib/env.ts`) blocks `VITE_USE_MOCKS=true` in production builds and refuses to silently fall back to mocks when `VITE_API_BASE_URL` or `VITE_SOCKET_URL` is missing.
- No database URLs, JWT signing secrets, or Supabase service-role keys belong in `VITE_*` variables.
- UI capability checks (`src/lib/capabilities.ts`) are UX helpers only; the Express backend remains authoritative.
