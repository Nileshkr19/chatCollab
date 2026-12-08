# ChatCollab Frontend Architecture

## Overview

`client/` is a React 19 + strict TypeScript + Vite 8 application built with a dark-first SaaS visual system (with runtime dark/light/system theme support) that connects directly to the Express 5 REST API and Socket.IO server in `server/`.

## Layering & Boundaries

1. **UI Components (`src/components/`, `src/features/*/components/`, `src/features/*/pages/`)**
   - Render accessible Radix/Tailwind primitives and feature UI.
   - Delegate server reads/writes exclusively through feature hooks and services.
2. **Feature Hooks (`src/features/*/hooks/`)**
   - Encapsulate TanStack Query (`useQuery`, `useInfiniteQuery`, `useMutation`) and optimistic cache reconciliation (such as optimistic message sends, edits, and reactions).
   - `useRealtimeSync` and `useChannelRealtimeRoom` (`src/hooks/useRealtimeSync.ts`) manage the Socket.IO connection lifecycle in `AppLayout` and channel room joins/leaves, updating TanStack Query caches and Zustand realtime state on incoming events.
3. **Service Contracts & Normalization (`src/services/contracts/`, `src/features/*/services/`)**
   - Typed contracts for `AuthService`, `WorkspaceService`, `MemberService`, `ChannelService`, `MessageService`, `AttachmentService`, `DirectMessageService`, `NotificationService`, `TaskService`, `SearchService`, `ProfileService`.
   - Service adapters normalize backend response shapes into consistent frontend domain models (e.g., flat vs. nested workspace members, populated channel invitation fields, array-based workspace permissions into role maps, and DM `peer` to `participant`).
   - Shared shell read helpers (`src/features/shell/services/shell.service.ts`) delegate directly to the normalized feature services so sidebar/header queries and feature views share consistent data shapes.
4. **Transport (`src/services/api/`, `src/services/socket/`)**
   - `apiClient` (`src/services/api/client.ts`) is an Axios instance configured with `withCredentials: true`, `Authorization: Bearer <accessToken>` injection, single-flight `401` refresh interceptor (`src/services/api/interceptors.ts`), and normalized `AppApiError` (`src/services/api/errors.ts`).
   - `RealtimeAdapter` (`src/services/socket/realtime-adapter.ts`) is implemented by `SocketIoRealtimeAdapter` (`src/services/socket/socket-realtime.ts`) using `socket.io-client` (`auth: { token }`, `withCredentials: true`, automatic channel re-join on reconnect).
5. **Client State (`src/stores/`)**
   - Zustand stores hold client/session/UI state only: `useAuthStore`, `useWorkspaceStore`, `useUiStore`, `useRealtimeStore`. Server entities stay in TanStack Query.

## Bundle Splitting, Accessibility & Theming

- **Bundle Splitting**: `vite.config.ts` configures Rolldown `codeSplitting` groups (`react-vendor`, `ui-vendor`, `data-vendor`, `emoji-data`, `emoji-mart`). `EmojiPickerPopover` (`src/features/chat/components/EmojiPickerPopover.tsx`) dynamically imports `emoji-mart` and `@emoji-mart/data` only when a user opens an emoji picker.
- **Accessibility & Responsive Shell**: Both `AppLayout` and `PublicLayout` expose skip-to-content links targeting `#main-content`, semantic `<main>` landmarks, keyboard shortcuts (`Ctrl/Cmd+K` quick search, `Enter`/`Shift+Enter` composer), Radix modal/dialog focus trapping, and mobile slide-over navigation/details drawers.
- **Preferences & Tokens**: `src/styles/tokens.css` defines dark-first CSS custom properties on `:root` plus `:root[data-theme="light"]`, toggled at runtime via `applyThemePreference()` (`src/lib/theme.ts`), while `useUiStore.messageDensity` adjusts timeline density (`COMFORTABLE` / `COMPACT`).

## Security & Configuration Guardrails

- `resolveRuntimeConfig()` (`src/lib/env.ts`) requires valid `http://` or `https://` URLs for both `VITE_API_BASE_URL` and `VITE_SOCKET_URL`; missing or malformed values fail fast in `src/main.tsx` with a fatal configuration screen rather than falling back to defaults.
- No database URLs, JWT signing secrets, or Supabase service-role keys belong in `VITE_*` variables.
- UI capability checks (`src/lib/capabilities.ts`) are UX helpers only; the Express backend remains authoritative.
